"""PROIEL and Perseus train only. Python, NumPy and scikit-learn 1.8."""
import json
import sys
extra = "--extension" in sys.argv
from pathlib import Path
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier

def serialize(nodes, i=0):
    node = nodes[i]
    if node['is_leaf']:
        return round(float(node['value']), 8)
    return [int(node['feature_idx']), float(node['num_threshold']),
            serialize(nodes, node['left']), serialize(nodes, node['right'])]

data = np.loadtxt('build/deps/extension.csv' if extra else 'build/deps/links.csv', delimiter=',', dtype=np.float32)
models = {}
for k, role in enumerate('vap'):
    rows = data[data[:, k+2] == 1]
    model = HistGradientBoostingClassifier(max_iter=120 if extra else 85, max_leaf_nodes=12, min_samples_leaf=40,
        learning_rate=0.105, l2_regularization=2, early_stopping=False, random_state=17)
    model.fit(rows[:, 1:], rows[:, 0])
    models[role] = dict(bias=float(model._baseline_prediction.item()),
                        trees=[serialize(t[0].nodes) for t in model._predictors])
    print(role, len(rows), int(rows[:, 0].sum()))
Path('link-extension.mjs' if extra else 'dependency-model.mjs').write_text(
    '// UD PROIEL and Perseus, CC BY-NC-SA 3.0. See docs/dependencias.md.\n'
    'export default '+json.dumps(models, separators=(',', ':')).replace('],[[','],\n[[')+';\n')
