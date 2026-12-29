#!/bin/bash
set -euo pipefail
umask 077
target=/opt/apprentice-judge
mkdir -m 700 "$target"
cd "$target"
fetch() {
  if [[ -f "/inputs/$1" ]]; then cp "/inputs/$1" "$1"
  else curl --fail --location --silent --show-error --retry 2 --proto '=https' --proto-redir '=https' "$2" -o "$1"
  fi
  echo "$3  $1" | sha256sum -c -
}
fetch llama.tar.gz https://github.com/ggml-org/llama.cpp/releases/download/b7400/llama-b7400-bin-ubuntu-x64.tar.gz 1d9db19b6002dd1a86c71730f147b98e7810ab4ecfe874a6ada408dcf6e88801
fetch qwen.gguf https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/a06e946bb6b655725eafa393f4a9745d460374c9/Qwen3-4B-Instruct-2507-Q4_K_M.gguf 3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597
mkdir archive bin
tar xzf llama.tar.gz --strip-components=1 -C archive
for name in llama-completion libllama.so.0 libggml.so.0 libggml-base.so.0 libggml-cpu-haswell.so; do
  cp -L "archive/$name" "bin/$name"
done
rm -r archive llama.tar.gz
LD_LIBRARY_PATH="$target/bin" bin/llama-completion --version
