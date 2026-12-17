import os
import sys
import csv
import joblib
import traceback
import numpy as np

from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix
)


# =========================================================
# PATH SETUP
# =========================================================

# This file is:
# backend/python/scripts/evaluate_face_shape.py
#
# Python root:
# backend/python/

PYTHON_ROOT = os.path.dirname(
    os.path.dirname(
        os.path.abspath(__file__)
    )
)

if PYTHON_ROOT not in sys.path:
    sys.path.insert(0, PYTHON_ROOT)


# =========================================================
# IMPORT EXISTING FEATURE PIPELINE
# =========================================================

from Face_Shape.face_utils import extract_landmarks


# =========================================================
# PATHS
# =========================================================

FACE_SHAPE_DIR = os.path.join(
    PYTHON_ROOT,
    "Face_Shape"
)

DATASET_PATH = os.path.join(
    FACE_SHAPE_DIR,
    "dataset",
    "test"
)

MODELS_DIR = os.path.join(
    FACE_SHAPE_DIR,
    "models"
)

MODEL_PATH = os.path.join(
    MODELS_DIR,
    "face_shape_model.pkl"
)

SCALER_PATH = os.path.join(
    MODELS_DIR,
    "scaler.pkl"
)

PCA_PATH = os.path.join(
    MODELS_DIR,
    "pca.pkl"
)

LABEL_ENCODER_PATH = os.path.join(
    MODELS_DIR,
    "label_encoder.pkl"
)

# Results will be stored here:
RESULTS_DIR = os.path.join(
    FACE_SHAPE_DIR,
    "evaluation"
)

WRONG_PREDICTIONS_PATH = os.path.join(
    RESULTS_DIR,
    "wrong_predictions.csv"
)

CONFUSION_MATRIX_PATH = os.path.join(
    RESULTS_DIR,
    "confusion_matrix.csv"
)

REPORT_PATH = os.path.join(
    RESULTS_DIR,
    "classification_report.txt"
)


# =========================================================
# CONFIGURATION
# =========================================================

SUPPORTED_EXTENSIONS = {
    ".jpg",
    ".jpeg",
    ".png",
    ".webp"
}


# =========================================================
# START
# =========================================================

print("\n")
print("=" * 70)
print("ANGELIC — FACE SHAPE BASELINE EVALUATION")
print("=" * 70)

print("\nPython Root:")
print(PYTHON_ROOT)

print("\nTest Dataset:")
print(DATASET_PATH)

print("\nModels:")
print(MODELS_DIR)


# =========================================================
# CHECK REQUIRED PATHS
# =========================================================

print("\n")
print("=" * 70)
print("CHECKING FILES")
print("=" * 70)

required_paths = {
    "Test Dataset": DATASET_PATH,
    "Face Shape Model": MODEL_PATH,
    "Scaler": SCALER_PATH,
    "PCA": PCA_PATH,
    "Label Encoder": LABEL_ENCODER_PATH
}

for name, path in required_paths.items():

    exists = os.path.exists(path)

    print(
        f"{name:<25}: "
        f"{'FOUND' if exists else 'MISSING'}"
    )

    if not exists:

        raise FileNotFoundError(
            f"{name} not found at:\n{path}"
        )


# =========================================================
# LOAD EXISTING MODELS
# =========================================================

print("\n")
print("=" * 70)
print("LOADING EXISTING MODEL PIPELINE")
print("=" * 70)

try:

    model = joblib.load(
        MODEL_PATH
    )

    print("Face Shape Model loaded.")

    scaler = joblib.load(
        SCALER_PATH
    )

    print("Scaler loaded.")

    pca = joblib.load(
        PCA_PATH
    )

    print("PCA loaded.")

    label_encoder = joblib.load(
        LABEL_ENCODER_PATH
    )

    print("Label Encoder loaded.")

except Exception as e:

    print("\nFailed to load model pipeline.")

    traceback.print_exc()

    raise


# =========================================================
# MODEL INFORMATION
# =========================================================

print("\n")
print("=" * 70)
print("MODEL INFORMATION")
print("=" * 70)

print(
    "\nClasses:"
)

print(
    list(label_encoder.classes_)
)

print(
    "\nModel:",
    type(model).__name__
)

print(
    "Scaler:",
    type(scaler).__name__
)

print(
    "PCA:",
    type(pca).__name__
)

if hasattr(pca, "n_components_"):

    print(
        "PCA Components:",
        pca.n_components_
    )

elif hasattr(pca, "n_components"):

    print(
        "PCA Configured Components:",
        pca.n_components
    )


# =========================================================
# DATASET DISCOVERY
# =========================================================

print("\n")
print("=" * 70)
print("DISCOVERING TEST DATASET")
print("=" * 70)

class_names = sorted(
    [
        name
        for name in os.listdir(DATASET_PATH)
        if os.path.isdir(
            os.path.join(
                DATASET_PATH,
                name
            )
        )
    ]
)

print("\nClasses found:")

for class_name in class_names:

    class_path = os.path.join(
        DATASET_PATH,
        class_name
    )

    image_count = 0

    for filename in os.listdir(class_path):

        extension = os.path.splitext(
            filename
        )[1].lower()

        if extension in SUPPORTED_EXTENSIONS:

            image_count += 1

    print(
        f"  {class_name:<15}: {image_count} images"
    )


# =========================================================
# EVALUATION ARRAYS
# =========================================================

y_true = []
y_pred = []

wrong_predictions = []

processed = 0
skipped = 0


# =========================================================
# PROCESS TEST DATASET
# =========================================================

print("\n")
print("=" * 70)
print("RUNNING BASELINE EVALUATION")
print("=" * 70)

print(
    "\nUsing the SAME feature extraction pipeline as production."
)

print(
    "No retraining will happen."
)

print(
    "No model files will be modified."
)


for actual_class in class_names:

    class_path = os.path.join(
        DATASET_PATH,
        actual_class
    )

    print(
        f"\nProcessing: {actual_class}"
    )

    filenames = sorted(
        os.listdir(class_path)
    )

    for filename in filenames:

        extension = os.path.splitext(
            filename
        )[1].lower()

        if extension not in SUPPORTED_EXTENSIONS:

            continue

        image_path = os.path.join(
            class_path,
            filename
        )

        try:

            # -------------------------------------------------
            # EXISTING PRODUCTION FEATURE PIPELINE
            # -------------------------------------------------

            result = extract_landmarks(
                image_path
            )

            if result is None:

                skipped += 1

                print(
                    f"  SKIPPED: {filename}"
                )

                continue

            features = np.array(
                result["features"],
                dtype=np.float32
            )

            # -------------------------------------------------
            # SAME MODEL PIPELINE
            # -------------------------------------------------

            features_scaled = scaler.transform(
                features.reshape(1, -1)
            )

            features_pca = pca.transform(
                features_scaled
            )

            prediction_encoded = model.predict(
                features_pca
            )[0]

            predicted_class = (
                label_encoder.inverse_transform(
                    [prediction_encoded]
                )[0]
            )

            # -------------------------------------------------
            # STORE RESULT
            # -------------------------------------------------

            y_true.append(
                actual_class
            )

            y_pred.append(
                predicted_class
            )

            processed += 1

            # -------------------------------------------------
            # WRONG PREDICTION
            # -------------------------------------------------

            if predicted_class != actual_class:

                confidence = None

                if hasattr(
                    model,
                    "predict_proba"
                ):

                    probabilities = (
                        model.predict_proba(
                            features_pca
                        )[0]
                    )

                    confidence = float(
                        np.max(
                            probabilities
                        )
                    )

                wrong_predictions.append({

                    "image": filename,

                    "image_path": image_path,

                    "actual": actual_class,

                    "predicted": predicted_class,

                    "confidence": (
                        round(
                            confidence,
                            6
                        )
                        if confidence is not None
                        else ""
                    )
                })

        except Exception as e:

            skipped += 1

            print(
                f"  ERROR: {filename}"
            )

            print(
                f"  Reason: {str(e)}"
            )


# =========================================================
# BASIC DATA VALIDATION
# =========================================================

print("\n")
print("=" * 70)
print("PROCESSING SUMMARY")
print("=" * 70)

print(
    "\nExpected test images:"
)

expected_images = 0

for class_name in class_names:

    class_path = os.path.join(
        DATASET_PATH,
        class_name
    )

    for filename in os.listdir(
        class_path
    ):

        extension = os.path.splitext(
            filename
        )[1].lower()

        if extension in SUPPORTED_EXTENSIONS:

            expected_images += 1

print(
    expected_images
)

print(
    "\nSuccessfully processed:",
    processed
)

print(
    "Skipped / failed:",
    skipped
)

print(
    "Predictions available:",
    len(y_pred)
)


if len(y_true) == 0:

    raise RuntimeError(
        "No valid test predictions were produced."
    )


# =========================================================
# ACCURACY
# =========================================================

accuracy = accuracy_score(
    y_true,
    y_pred
)


# =========================================================
# CLASSIFICATION REPORT
# =========================================================

report = classification_report(
    y_true,
    y_pred,
    labels=label_encoder.classes_,
    target_names=label_encoder.classes_,
    zero_division=0
)


# =========================================================
# CONFUSION MATRIX
# =========================================================

matrix = confusion_matrix(
    y_true,
    y_pred,
    labels=label_encoder.classes_
)


# =========================================================
# PRINT RESULTS
# =========================================================

print("\n")
print("=" * 70)
print("BASELINE RESULTS")
print("=" * 70)

print(
    f"\nAccuracy: {accuracy * 100:.2f}%"
)

print("\nClassification Report:\n")

print(
    report
)

print(
    "\nConfusion Matrix:"
)

print(
    "\nRows    = Actual"
)

print(
    "Columns = Predicted\n"
)

print(
    "Classes:"
)

print(
    list(label_encoder.classes_)
)

print()

print(
    matrix
)


# =========================================================
# CREATE RESULTS DIRECTORY
# =========================================================

os.makedirs(
    RESULTS_DIR,
    exist_ok=True
)


# =========================================================
# SAVE WRONG PREDICTIONS
# =========================================================

with open(
    WRONG_PREDICTIONS_PATH,
    "w",
    newline="",
    encoding="utf-8"
) as file:

    writer = csv.DictWriter(
        file,
        fieldnames=[
            "image",
            "image_path",
            "actual",
            "predicted",
            "confidence"
        ]
    )

    writer.writeheader()

    writer.writerows(
        wrong_predictions
    )


# =========================================================
# SAVE CONFUSION MATRIX
# =========================================================

with open(
    CONFUSION_MATRIX_PATH,
    "w",
    newline="",
    encoding="utf-8"
) as file:

    writer = csv.writer(
        file
    )

    writer.writerow(
        [
            "Actual / Predicted"
        ]
        +
        list(
            label_encoder.classes_
        )
    )

    for index, row in enumerate(matrix):

        writer.writerow(
            [
                label_encoder.classes_[index]
            ]
            +
            row.tolist()
        )


# =========================================================
# SAVE CLASSIFICATION REPORT
# =========================================================

with open(
    REPORT_PATH,
    "w",
    encoding="utf-8"
) as file:

    file.write(
        "ANGELIC — FACE SHAPE BASELINE EVALUATION\n"
    )

    file.write(
        "=" * 60
    )

    file.write(
        "\n\n"
    )

    file.write(
        f"Expected images: {expected_images}\n"
    )

    file.write(
        f"Processed images: {processed}\n"
    )

    file.write(
        f"Skipped images: {skipped}\n"
    )

    file.write(
        f"Accuracy: {accuracy * 100:.2f}%\n"
    )

    file.write(
        "\nClassification Report:\n\n"
    )

    file.write(
        report
    )

    file.write(
        "\n\nConfusion Matrix:\n\n"
    )

    file.write(
        str(matrix)
    )


# =========================================================
# FINAL SUMMARY
# =========================================================

print("\n")
print("=" * 70)
print("RESULT FILES")
print("=" * 70)

print(
    "\nWrong predictions:"
)

print(
    WRONG_PREDICTIONS_PATH
)

print(
    "\nConfusion matrix:"
)

print(
    CONFUSION_MATRIX_PATH
)

print(
    "\nClassification report:"
)

print(
    REPORT_PATH
)

print("\n")
print("=" * 70)
print("BASELINE EVALUATION COMPLETE")
print("=" * 70)
print("\n")