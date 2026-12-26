"""Tabulate CLI counters from published records. No model or network calls."""
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import tarfile

ROOT = Path(__file__).resolve().parents[1]
BATCHES = ROOT / 'demo/milo-handover/evidence/model-batches'


def report():
    labels = ['agent_input', 'agent_cached', 'agent_output', 'judge_input', 'judge_cached',
              'judge_output', 'votes', 'split_questions', 'repeated_questions', 'conflicts', 'total_tokens']
    print('batch', *labels, sep='\t')
    all_usage = Counter()
    for batch in sorted(BATCHES.glob('*/manifest.json')):
        index = json.loads(batch.read_bytes())
        usage = Counter()
        for row in index['runs']:
            path, = row['files']
            archive = batch.parent / path
            if sha256(archive.read_bytes()).hexdigest() != row['files'][path]:
                raise ValueError(f'Archive checksum mismatch in {path}')
            with tarfile.open(archive, 'r:xz') as records:
                grade = json.load(records.extractfile('grade.json'))
                usage['split_questions'] += sum(not q['unanimous'] for q in grade.get('questions', []))
                if 'judge-votes.jsonl' in records.getnames():
                    votes = list(map(json.loads, records.extractfile('judge-votes.jsonl')))
                    if len(votes) != 3 * len(grade['questions']):
                        raise ValueError('Expected three votes for each question')
                    # E4 and E6 independently check the standing of each
                    # neighbour request. Count equivalent judgments explicitly.
                    decisions = defaultdict(list)
                    for n in range(0, len(votes), 3):
                        group = votes[n:n + 3]
                        key, = {entry['input_sha256'] for entry in group}
                        answers = Counter(entry['answer']['answer'] for entry in group)
                        decisions[key].append(answers.most_common(1)[0][0])
                    usage['repeated_questions'] += sum(len(v) - 1 for v in decisions.values())
                    usage['conflicts'] += sum(len(set(v)) > 1 for v in decisions.values())
                    for vote in votes:
                        usage['votes'] += 1
                        counters = vote['usage']
                        usage['judge_input'] += counters['input_tokens']
                        usage['judge_cached'] += counters.get('cached_input_tokens', 0)
                        usage['judge_output'] += counters['output_tokens']
            counters = row['usage']
            usage['agent_input'] += counters['input_tokens']
            usage['agent_cached'] += counters.get('cache_read_input_tokens', 0)
            usage['agent_output'] += counters['output_tokens']
        usage['total_tokens'] = sum(usage[k] for k in labels if k.endswith(('_input', '_output')))
        print(batch.parent.name, *(usage[k] for k in labels), sep='\t')
        all_usage.update(usage)
    print('all', *(all_usage[k] for k in labels), sep='\t')


if __name__ == '__main__':
    report()
