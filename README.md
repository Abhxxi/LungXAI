# LungXAI

An Explainable Deep Learning Framework for Multi-Label Lung Disease Detection Using Chest X-Ray Images.

## Overview

LungXAI is a computer vision research project that combines deep learning and explainable artificial intelligence to identify 12 pulmonary findings from chest X-ray images.

The system integrates DenseNet121, transfer learning, disease-specific decision thresholds and Grad-CAM visualization into an interactive web application.

## Key Features

- Multi-label chest X-ray classification
- Detection of 12 pulmonary findings
- Disease-specific prediction thresholds
- Grad-CAM heatmap visualization
- Input sensitivity analysis
- Interactive radiology dashboard
- Downloadable PDF reports
- Model performance dashboard
- Light and dark interface modes

## Supported Findings

| No. | Finding |
|---|---|
| 1 | Atelectasis |
| 2 | Effusion |
| 3 | Infiltration |
| 4 | Mass |
| 5 | Nodule |
| 6 | Pneumonia |
| 7 | Pneumothorax |
| 8 | Consolidation |
| 9 | Edema |
| 10 | Emphysema |
| 11 | Fibrosis |
| 12 | Pleural Thickening |

## Dataset

The project uses the NIH ChestX-ray14 dataset, containing 112,120 chest X-ray images from 30,805 patients.

| Partition | Images |
|---|---:|
| Training | 73,916 |
| Validation | 12,608 |
| Testing | 25,596 |
| Total | 112,120 |

Patient-level separation is maintained across the training, validation and testing partitions.

## Methodology

### Model V1

- ImageNet-pretrained DenseNet121
- Frozen feature extraction layers
- Weighted binary cross-entropy loss
- Multi-label classification head

### Model V2

- CheXpert-pretrained DenseNet121
- Selective fine-tuning
- Grayscale image preprocessing
- Weighted binary cross-entropy loss
- Validation-based threshold optimization
- Class-specific Grad-CAM visualization

## System Architecture

Chest X-Ray Image
        |
Image Preprocessing
        |
DenseNet121
        |
Multi-Label Classification
        |
Disease-Specific Thresholds
        |
Grad-CAM and Sensitivity Analysis
        |
Interactive Dashboard and PDF Report

## Technology Stack

| Component | Technology |
|---|---|
| Programming Language | Python, JavaScript |
| Deep Learning | PyTorch |
| Model Architecture | DenseNet121 |
| Medical Imaging | TorchXRayVision |
| Explainability | Grad-CAM |
| Backend | FastAPI |
| Frontend | React |
| Evaluation | Scikit-learn |
| Training Environment | Kaggle |
| Development Environment | VS Code |

## Experimental Results

| Metric | V1 | V2 |
|---|---:|---:|
| Macro Accuracy | 68.06% | 77.89% |
| Macro Precision | 12.81% | 14.74% |
| Macro Recall | 52.26% | 37.81% |
| Macro Specificity | 66.78% | 79.55% |
| Macro F1 Score | 19.74% | 20.77% |
| Macro ROC-AUC | 67.69% | 67.89% |
| Macro Average Precision | 14.72% | 15.18% |

V2 achieved a validation macro ROC-AUC of 73.94%.

V1 and V2 use different decision-threshold strategies. Therefore, the observed differences cannot be attributed exclusively to model fine-tuning.

## Repository Structure

    LungXAI/
    |-- backend/
    |-- frontend/
    |-- models/
    |-- notebooks/
    |-- results/
    |   |-- v1/
    |   |-- v2/
    |-- extras/
    |-- tests/
    |-- launch.py
    |-- requirements.txt
    |-- Start_LungXAI.cmd
    |-- INSTALLATION.md
    |-- README.md

## Installation

Refer to INSTALLATION.md for detailed setup instructions.

Trained model weights must be obtained separately before running inference. Model weights and raw dataset images are not currently distributed through this repository.

## Research Limitations

- Class imbalance affects detection performance.
- Dataset labels may contain annotation noise.
- Differences between validation and testing distributions affect generalization.
- Prediction scores are not calibrated clinical probabilities.
- Grad-CAM highlights model attention but does not establish clinically validated localization.
- Input sensitivity analysis is not a calibrated uncertainty estimate.
- Clinical severity and cancer staging are not supported.

## Future Work

- External dataset validation
- Improved class imbalance handling
- Probability calibration
- Enhanced classification performance
- Clinical validation of explainability methods

## Author

S Abhinav

Department of Computer Science and Engineering

CHRIST (Deemed to be University), Kengeri Campus

## Project Guide

Prof. Shruti Jalapur

## Disclaimer

LungXAI is an academic research prototype developed for educational and experimental purposes. It is not a clinically validated medical device and must not be used as a substitute for professional medical diagnosis.

## License

License and model redistribution terms are pending review.
