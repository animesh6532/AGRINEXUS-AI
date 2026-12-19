# Model validation

## What the numbers mean

The figures below come from saved notebook outputs. They describe the original experiments. The repository has no independent labeled evaluation set that can establish current local field accuracy. The API tests exercise the deployed artifacts, input handling and response consistency. An inference test with a generated image verifies the pipeline only.

| Service | Recorded test result | Interpretation |
| --- | --- | --- |
| [Crop selection](../Notebook/01_crop_recommendation.ipynb) | Accuracy 98.79%, macro F1 0.9878 | The classifier covers 22 crops. Rankings in the broader recommendation system also depend on suitability rules. |
| [Leaf disease](../Notebook/02_plant_disease_detection.ipynb) | Top-1 96.21% | In-domain images only. Field backgrounds and unfamiliar conditions need separate testing. |
| [Fertilizer](../Notebook/03_fertilizer_recommendation.ipynb) | Accuracy 93.50%, balanced accuracy 85.84% | The fitted encoder includes media links. Serving excludes this signal by passing an unseen value. Retrain without links and validate on held-out districts before relying on this metric. |
| [Irrigation](../Notebook/04_irrigation_prediction.ipynb) | Three-hour MAE 0.000519 vs persistence 0.000311 m³/m³ | Lower error favors carrying forward the current reading. The field overview lacks hourly history. Manual inference requires all seven inputs. |
| [Visual pest](../Notebook/05_pest_prediction.ipynb) | Top-1 29.51%, top-5 56.67% | Use as a shortlist. A high individual score cannot establish species identity. |
| [Environmental pest risk](../Notebook/05_pest_prediction.ipynb) | Accuracy 96%, macro F1 0.9214 | Regional severity and species identification are different tasks. |
| [Soil carbon](../Notebook/06_soil_analysis.ipynb) | MAE 6.3331 g/kg | European training coverage. Indian soil measurements require separate validation. |
| [Yield](../Notebook/07_yield_prediction.ipynb) | R² 0.9529, MAE 13.8243 | The dataset mixes target conventions. The notebook lists Crop_Year but the deployed encoder takes nine features without it. Reproduce evaluation with the deployed artifact before interpreting absolute errors. |

## Reproduce the checks

Run from the repository root in PowerShell with project dependencies installed.

```powershell
Set-Location backend
python -m pytest -q
Set-Location ../frontend
npm.cmd run build
npm.cmd run lint
```

## Measure accuracy on new data

Keep the evaluation data separate from training and tuning. Split by farm and season for field observations and by source or specimen for photos. For time series, evaluate forward in time against persistence. Record artifact version, region, units, measurement time, input provenance and verified outcome. Report sample counts, per-class recall, macro F1 and calibration for classifiers. Report MAE and interval coverage by crop and location for regressors. Track unavailable predictions separately.

The input checks follow the fitted category lists because [scikit-learn's encoder](https://scikit-learn.org/stable/modules/generated/sklearn.preprocessing.OneHotEncoder.html) can silently encode an unknown value as all zeros. Follow [scikit-learn's evaluation guidance](https://scikit-learn.org/stable/common_pitfalls.html) to avoid leakage when retraining.
