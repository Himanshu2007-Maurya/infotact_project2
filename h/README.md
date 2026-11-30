# TerraSpectra — Day 10 Package

This package contains the Day 10 Colab notebook for training a baseline unsupervised 3D convolutional autoencoder on the Day 7 hyperspectral patch tensors.

## Important
- Upload the **executed Day 7 output ZIP** containing the train/validation/test `.pt` tensors to Colab.
- The notebook searches for `.pt` files and attempts to identify train, validation, and test tensors by filename. If filenames differ, edit the three path variables in Cell 3.
- Expected model input layout is `(N, C, spectral_bands, height, width)`, typically `(N, 1, 204, 9, 9)`.
- This is an unsupervised reconstruction model. There are no verified Healthy/Diseased labels, so it does not produce disease classes, probabilities, or validated farm risk levels.
- Run all cells in order. The final cell downloads `TerraSpectra_Day10_Outputs.zip`.

## Outputs
- `terraspectra_day10_autoencoder.pt`
- `training_history.json`
- `test_reconstruction_scores.csv`
- `day10_metrics.json`

## Suggested commit
`Day 10: Train unsupervised 3D hyperspectral autoencoder baseline`
