# Day 10 technical notes

## Objective
Learn a reconstruction representation from hyperspectral patches without relying on disease labels that are not currently available.

## Model
A baseline 3D convolutional autoencoder. It compresses the spectral axis with 3D convolutions and reconstructs the input cube patch.

## Loss
Mean Squared Error (MSE) between input and reconstruction.

## Evaluation
Training and validation reconstruction MSE; held-out test per-patch reconstruction MSE.

## Interpretation limits
A high reconstruction error can indicate an unusual sample relative to the training distribution, but it does not establish a crop disease. A disease/risk mapping requires independent labelled field observations, calibration, geospatial alignment and validation.
