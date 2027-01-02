#!/usr/bin/env python3
"""Draws the portraits of datasets/portraits/ again from the recipes in its index.json (seed, truncation, edits).

  python3 scripts/portraits.py StyleGAN2_512_Cmul1_FFHQ_B12G4_scratch_800k.pth OUT_DIR [person-id ...]

The weights are a file of the GFPGAN release v0.1.0 (github.com/TencentARC/GFPGAN/releases; its SHA-256 is in index.json).
Needs PyTorch and Pillow. The picture is the same on another machine, its JPEG bytes may not be; the dataset generator
uses the files in datasets/portraits/ and not this script. The faces are of people who do not exist.
"""
import hashlib, json, math, os, pickle, sys, types
import torch, torch.nn.functional as F
from PIL import Image

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'datasets', 'portraits')
ALLOWED = {('collections', 'OrderedDict'), ('torch._utils', '_rebuild_tensor_v2'), ('torch._utils', '_rebuild_parameter')}


class Tensors(pickle.Unpickler):
    """The weights are an old pickle file: only tensors are read from it, no other object is built."""
    def find_class(self, module, name):
        if (module, name) in ALLOWED or (module == 'torch' and name.endswith('Storage')):
            return super().find_class(module, name)
        raise pickle.UnpicklingError(f'{module}.{name} is not a tensor')


def load(file):
    safe = types.ModuleType('safe')
    safe.Unpickler, safe.UnpicklingError, safe.load = Tensors, pickle.UnpicklingError, lambda f, **k: Tensors(f, **k).load()
    return torch.load(file, map_location='cpu', weights_only=False, pickle_module=safe)['params_ema']


class Generator:
    def __init__(self, weights):
        self.p = weights
        k = torch.tensor([1., 3., 3., 1.]); k = k[None] * k[:, None]; self.kernel = k / k.sum() * 4
        with torch.no_grad():
            self.mean = self.style(torch.randn(8192, 512, generator=torch.Generator().manual_seed(1))).mean(0, keepdim=True)

    def style(self, z):
        x = z * torch.rsqrt(z.pow(2).mean(1, keepdim=True) + 1e-8)
        for i in range(1, 9):
            x = F.leaky_relu(F.linear(x, self.p[f'style_mlp.{i}.weight'] * 0.01 / math.sqrt(512)) + self.p[f'style_mlp.{i}.bias'] * 0.01, 0.2) * math.sqrt(2)
        return x

    def blur(self, x, a, b):
        n, c, h, w = x.shape
        return F.conv2d(F.pad(x, (a, b, a, b)).reshape(n * c, 1, h + a + b, w + a + b), self.kernel[None, None]).reshape(n, c, h + a + b - 3, w + a + b - 3)

    def double(self, x):
        n, c, h, w = x.shape
        y = torch.zeros(n, c, h * 2, w * 2); y[:, :, ::2, ::2] = x
        return self.blur(y, 2, 1)

    def conv(self, x, name, w, demodulate=True, upsample=False):
        k = self.p[name + '.weight'][0]; n, c, h, wd = x.shape; size = k.shape[-1]
        m = self.p[name + '.modulation.weight']
        s = F.linear(w, m / math.sqrt(m.shape[1]), self.p[name + '.modulation.bias'])
        k = k[None] * s[:, None, :, None, None] / math.sqrt(k.shape[1] * size * size)
        if demodulate:
            k = k * torch.rsqrt(k.pow(2).sum([2, 3, 4], keepdim=True) + 1e-8)
        x = x.reshape(1, n * c, h, wd)
        if upsample:
            y = F.conv_transpose2d(x, k.transpose(1, 2).reshape(n * c, -1, size, size), stride=2, groups=n)
            return self.blur(y.reshape(n, -1, y.shape[2], y.shape[3]), 1, 1)
        return F.conv2d(x, k.reshape(-1, c, size, size), padding=size // 2, groups=n).reshape(n, -1, h, wd)

    def layer(self, x, name, w, i, upsample=False):
        x = self.conv(x, name + '.modulated_conv', w, True, upsample) + self.p[name + '.weight'] * self.p[f'noises.noise{i}']
        return F.leaky_relu(x + self.p[name + '.activate.bias'][None, :, None, None], 0.2) * math.sqrt(2)

    def rgb(self, x, name, w, skip=None):
        y = self.conv(x, name + '.modulated_conv', w, False) + self.p[name + '.bias']
        return y if skip is None else y + self.double(skip)

    @torch.no_grad()
    def picture(self, seed, truncation, shift):
        w = self.mean + truncation * (self.style(torch.randn(1, 512, generator=torch.Generator().manual_seed(seed))) - self.mean) + shift
        x = self.layer(self.p['constant_input.weight'], 'style_conv1', w, 0); skip = self.rgb(x, 'to_rgb1', w)
        for i in range(7):
            x = self.layer(x, f'style_convs.{2 * i}', w, 2 * i + 1, True); x = self.layer(x, f'style_convs.{2 * i + 1}', w, 2 * i + 2)
            skip = self.rgb(x, f'to_rgbs.{i}', w, skip)
        return Image.fromarray(((skip[0].clamp(-1, 1) + 1) * 127.5).byte().permute(1, 2, 0).numpy())


def main():
    weights, out, wanted = sys.argv[1], sys.argv[2], set(sys.argv[3:])
    index = json.load(open(os.path.join(HERE, 'index.json'), encoding='utf8'))
    directions = {k: torch.tensor(v) for k, v in json.load(open(os.path.join(HERE, 'directions.json'), encoding='utf8'))['directions'].items()}
    if hashlib.sha256(open(weights, 'rb').read()).hexdigest() != index['source']['generation']['parameters']['model_sha256']:
        sys.exit('These are not the weights the portraits were made with.')
    generator = Generator(load(weights))
    os.makedirs(out, exist_ok=True)
    for p in index['portraits']:
        if wanted and p['person_id'] not in wanted:
            continue
        shift = sum((directions[k] * v for k, v in p['edits'].items()), torch.zeros(512))
        generator.picture(p['seed'], p['truncation'], shift).resize((p['width'], p['height']), Image.LANCZOS).save(os.path.join(out, p['file']), quality=70, optimize=True)


if __name__ == '__main__':
    main()
