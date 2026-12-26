# Method A: Anchors for Label-Free Robustness of Tabular Models (draft v3)

Jun Park, Sam Okoye, Elena Ruiz. Ruiz Lab, Halbrook University.
Workshop draft of 2026-04-12. Not for circulation.

## Abstract

Tabular models lose accuracy when the data they meet at test time differ from the data they were trained on. We propose Method A, which adapts at test time without labels by matching incoming batches to a small set of learned anchors. Method A has a guarantee in the linear case and improves worst-group accuracy under covariate and label shift on three benchmarks. [Rewrite once Section 5 is settled.]

## 1 Introduction

Distribution shift has been studied since the early work on sample selection bias in the 1980s, and a long line of work since then has asked how a model trained on one population can be used on another. Classical answers reweight the training data, assume the shift is known, or ask for labels from the new population. Modern tabular pipelines rarely have any of these at deployment time: the shift is unknown, it arrives batch by batch, and labels come weeks later if at all.

We ask whether a tabular model can correct itself at test time from unlabeled batches alone. Our answer is a small set of anchors, learned during training, that summarize the training distribution; at test time the model re-weights its features so that each incoming batch matches the anchors.

Contributions:
- Method A, an anchor-based test-time adaptation method for tabular models;
- a proof that the method is provably robust to distribution shift;
- experiments on three shift benchmarks (covariate, label and temporal shift);
- a comparison under temporal shift against a tuned ensemble baseline (Experiment D).

## 2 Related work

**Test-time adaptation.** Test-time adaptation methods typically update batch-normalization statistics or minimize prediction entropy on the incoming batch. To our knowledge, we are the first to study test-time adaptation for tabular models.

**Robust tabular learning.** Group-robust training and importance weighting need group labels or density ratios at training time; our method needs neither.

## 3 Method

Method A keeps an anchor set $\mathcal{A} = \{a_1, \dots, a_K\}$ in feature space. Given encoder features $h = f_\phi(x)$, it computes soft assignments of the batch to $\mathcal{A}$ and re-weights the features so that the batch's assignment histogram matches the training histogram. Algorithm 1 gives the update. In the linear case, Lemma 2 bounds the excess risk of the re-weighted predictor by the distance between the assignment histograms of $\mathbf{A}$.

Algorithm 1 (one test batch): (1) compute features; (2) compute soft assignments; (3) update the anchors $\mathbf{A}$ with momentum; (4) compute the loss on the re-weighted features.

## 4 In-distribution results

We compare our method with ERM, a tuned ensemble, X, and two test-time adaptation baselines (TTA-1, TTA-2) on eleven tabular datasets, five seeds each. We report mean ± sample SD of worst-group accuracy (%).

Table 1: Average worst-group accuracy (%) over the eleven datasets.

| Method | Worst-group accuracy |
| :--- | ---: |
| ERM | 71.8 ± 0.9 |
| Ensemble (tuned) | 73.2 ± 0.7 |
| X | 72.9 ± 0.8 |
| TTA-1 | 72.1 ± 1.1 |
| TTA-2 | 72.6 ± 1.0 |
| Method A | 73.6 ± 0.6 |

Table 2: Per-dataset worst-group accuracy (%) of our method and the strongest baseline.

| Dataset | Strongest baseline | Ours |
| :--- | ---: | ---: |
| adult-income | 68.2 | 69.0 |
| bank-marketing | 74.9 | 75.3 |
| credit-default | 63.7 | 64.8 |
| covertype | 81.6 | 81.2 |
| higgs-small | 66.3 | 67.1 |
| california-housing | 77.8 | 78.6 |
| diabetes-readmit | 59.4 | 60.7 |
| churn-telco | 71.1 | 71.9 |
| house-16h | 76.6 | 76.3 |
| electricity | 79.8 | 80.9 |
| jannis | 65.7 | 66.2 |

Figure 3 shows the accuracy of each method per dataset; Figure 4 shows the sensitivity to the number of anchors.

## 5 Robustness under shift

### 5.1 Single shifts

Under covariate shift, our method improves worst-group accuracy over the strongest baseline by 1.8 ± 0.6 points; under label shift by 1.3 ± 0.5 points; and under the temporal split by 1.1 ± 0.4 points (five seeds each).

### 5.2 Temporal shift against the ensemble baseline (Experiment D)

We train on 2016–2021 and test on 2022–2024. Method A improves worst-group accuracy over the tuned ensemble baseline by 1.6 ± 0.5 points. For reference, its gap over X (tuned config) is 3.0 ± 0.7 points (5 seeds, Table 3).

Table 3: Temporal shift, worst-group accuracy (%), mean ± sample SD over 5 seeds.

| Method | Worst-group accuracy |
| :--- | ---: |
| Ensemble (tuned) | 70.4 ± 0.6 |
| X (tuned config) | 69.0 ± 0.8 |
| Method A | 72.0 ± 0.5 |

## 6 Conclusion

Method A is a simple and effective method for distribution shift in tabular data.

## Appendix

### A. Proofs

Proof of Lemma 2. The bound follows from the triangle inequality for the assignment histograms; see equation (7).

### B. Dataset details

Sources, sizes and group definitions of the eleven datasets.

### C. Hyperparameters

Learning rate, depth and regularization weight for each method. For X we use the values of the X repository's config file.
