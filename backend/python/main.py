from fastapi import FastAPI, UploadFile, HTTPException, Form
from fastapi.responses import JSONResponse, FileResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi import File

import stone
import os
import uuid
import colorsys
import numpy as np
import joblib
import traceback
import io
import tempfile
from PIL import Image, UnidentifiedImageError

from dotenv import load_dotenv
from chatbot.router import router as chatbot_router

from Face_Shape.face_utils import (
    extract_landmarks
)

load_dotenv()

# /stone upload limit (P5). Defined here because the request-size guard
# below needs it before the route is declared.
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
# Room for the multipart boundaries and headers around the image itself.
MULTIPART_OVERHEAD_BYTES = 64 * 1024


class StoneRequestSizeLimit:
    """Reject oversized /stone requests before the body is received.

    FastAPI parses the whole multipart body into a temp file before the
    route runs, so the in-route limit alone cannot stop a huge upload.
    Browsers always send Content-Length for FormData uploads, and the
    server never delivers more bytes than that header declares, so checking
    it here bounds what is read. Requests without it get 411.
    """

    def __init__(self, app, path="/stone",
                 max_bytes=MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES):
        self.app = app
        self.path = path
        self.max_bytes = max_bytes

    async def __call__(self, scope, receive, send):
        if (
            scope["type"] == "http"
            and scope.get("method") == "POST"
            and scope.get("path") == self.path
        ):
            length = dict(scope.get("headers") or []).get(b"content-length")
            if length is None or not length.isdigit():
                return await JSONResponse(
                    status_code=411,
                    content={"detail": "Please upload the photo again."},
                )(scope, receive, send)
            if int(length) > self.max_bytes:
                return await JSONResponse(
                    status_code=413,
                    content={"detail": "Image is too large. Please upload a photo under 10 MB."},
                )(scope, receive, send)
        await self.app(scope, receive, send)


app = FastAPI()

# Added before CORS so CORS wraps it and browsers can read its 413/411.
app.add_middleware(StoneRequestSizeLimit)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://angelic-viv.vercel.app",
        "http://localhost:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chatbot_router, prefix="/api")


print("FACE SHAPE MODEL INITIALIZATION")

try:

    BASE_DIR = os.path.dirname(
        os.path.abspath(__file__)
    )

    MODELS_DIR = os.path.join(
        BASE_DIR,
        "Face_Shape",
        "models"
    )

    print(MODELS_DIR)

    # =====================================
    # MODEL PATHS
    # =====================================

    face_shape_model_path = os.path.join(
        MODELS_DIR,
        "face_shape_model.pkl"
    )

    scaler_path = os.path.join(
        MODELS_DIR,
        "scaler.pkl"
    )

    pca_path = os.path.join(
        MODELS_DIR,
        "pca.pkl"
    )

    label_encoder_path = os.path.join(
        MODELS_DIR,
        "label_encoder.pkl"
    )

    print("\nChecking Model Files...")

    print(
        "Model Exists:",
        os.path.exists(face_shape_model_path)
    )

    print(
        "Scaler Exists:",
        os.path.exists(scaler_path)
    )

    print(
        "PCA Exists:",
        os.path.exists(pca_path)
    )

    print(
        "Label Encoder Exists:",
        os.path.exists(label_encoder_path)
    )

    # =====================================
    # LOAD MODEL
    # =====================================

    print("\nLoading Face Shape Model...")

    face_shape_model = joblib.load(
        face_shape_model_path
    )

    print("Model Loaded")

    face_shape_scaler = joblib.load(
        scaler_path
    )

    print("Scaler Loaded")

    face_shape_pca = joblib.load(
        pca_path
    )

    print("PCA Loaded")

    label_encoder = joblib.load(
        label_encoder_path
    )

    print("Label Encoder Loaded")

    print(
        "\nFace shape model loaded successfully."
    )

except Exception as e:

    print("\n==============================")
    print("FACE SHAPE STARTUP ERROR")
    print("==============================")

    print(str(e))

    traceback.print_exc()

    face_shape_model = None
    face_shape_scaler = None
    face_shape_pca = None
    label_encoder = None

# ============================
# SKIN TONE Logic
# ============================

def hex_to_skin_tone(hex_color: str) -> str:
    hex_color = hex_color.lstrip("#")
    r, g, b = tuple(int(hex_color[i:i+2], 16) for i in (0, 2, 4))
    r, g, b = [x / 255.0 for x in (r, g, b)]
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    l = l * 100  # Lightness in %
    h = h * 360  # Hue in degrees

    if l > 75:
        return "Fair"
    elif 60 < l <= 75:
        return "Light"
    elif 45 < l <= 60:
        return "Medium"
    elif 35 < l <= 45:
        return "Olive"
    elif 25 < l <= 35:
        return "Brown"
    else:
        return "Dark"

def map_tone_label_to_season(tone_label):
    mapping = {
        "BF": {"season": "Spring", "undertone": "Warm"},
        "BC": {"season": "Summer", "undertone": "Cool"},
        "BW": {"season": "Autumn", "undertone": "Warm"},
        "BG": {"season": "Winter", "undertone": "Cool"},
        "BE": {"season": "Autumn", "undertone": "Warm"},
        "BI": {"season": "Spring", "undertone": "Neutral"},
        "BD": {"season": "Winter", "undertone": "Cool"},
        "BH": {"season": "Spring", "undertone": "Deep Warm"},
        "CF": {"season": "Summer", "undertone": "Fair Cool"},
        "CG": {"season": "Winter", "undertone": "Cool Neutral"},
        "BK": {"season": "Autumn", "undertone": "Deep Warm"} ,
    }

    if tone_label not in mapping:
        print(f"Unknown tone_label '{tone_label}' encountered. Defaulting.")
        return {"season": "Unknown", "undertone": "Unknown"}

    return mapping[tone_label]

def map_undertone_season_to_colors(skin_tone_label):
    suitable = get_suitable_colors().get(skin_tone_label)
    avoid = get_avoid_colors().get(skin_tone_label)
    return {"suitable": suitable, "avoid": avoid}
def get_suitable_colors():
    return {
        "Fair": [
            {"hex": "#000080", "name": "Navy Blue"},
            {"hex": "#4169E1", "name": "Royal Blue"},
            {"hex": "#50C878", "name": "Emerald Green"},
            {"hex": "#556B2F", "name": "Olive Green"},
            {"hex": "#E0115F", "name": "Ruby Red"},
            {"hex": "#580F41", "name": "Deep Purple"},
            {"hex": "#FFB6C1", "name": "Soft Pink"},
            {"hex": "#C8A2C8", "name": "Lilac"},
            {"hex": "#89CFF0", "name": "Baby Blue"},
            {"hex": "#8B4513", "name": "Warm Brown"},
            {"hex": "#3C1414", "name": "Chocolate"},
            {"hex": "#36454F", "name": "Charcoal Gray"},
            {"hex": "#D2B48C", "name": "Tan"},
            {"hex": "#C2B280", "name": "Sand"},
        ],
        "Light": [ 
            {"hex": "#50C878", "name": "Emerald Green"},
            {"hex": "#0F52BA", "name": "Sapphire Blue"},
            {"hex": "#000080", "name": "Navy Blue"},
            {"hex": "#E0115F", "name": "Ruby Red"},
            {"hex": "#580F41", "name": "Deep Purple"},
            {"hex": "#C8A2C8", "name": "Lilac"},
            {"hex": "#FFB6C1", "name": "Soft Pink"},
            {"hex": "#89CFF0", "name": "Baby Blue"},
            {"hex": "#FFDAB9", "name": "Pale Peach"},
            {"hex": "#000000", "name": "Black"},
            {"hex": "#FFFFFF", "name": "White"},
            {"hex": "#36454F", "name": "Charcoal"},
            {"hex": "#808080", "name": "Grey"},
            {"hex": "#808000", "name": "Olive"},
            {"hex": "#D2B48C", "name": "Tan"},
        ],

        "Medium": [
            {"hex": "#50C878", "name": "Emerald Green"},
            {"hex": "#0F52BA", "name": "Sapphire Blue"},
            {"hex": "#E0115F", "name": "Ruby Red"},
            {"hex": "#3B2F2F", "name": "Dark Brown"},
            {"hex": "#000000", "name": "Black"},
            {"hex": "#6B8E23", "name": "Olive Green"},
            {"hex": "#E2725B", "name": "Terracotta"},
            {"hex": "#654321", "name": "Rich Brown"},
            {"hex": "#FF7F50", "name": "Coral"},
            {"hex": "#FF8C00", "name": "Warm Orange"},
            {"hex": "#4682B4", "name": "Warm Blue"},
            {"hex": "#D8BFD8", "name": "Muted Lavender"},
            {"hex": "#FADADD", "name": "Soft Pink"},
            {"hex": "#B0E0E6", "name": "Soft Blue"},
            {"hex": "#F4A460", "name": "Sandy Beige"},
            {"hex": "#C3B091", "name": "Warm Taupe"},
        ],

        "Olive": [
            {"hex": "#8B4513", "name": "Warm Brown"},
            {"hex": "#C3B091", "name": "Khaki"},
            {"hex": "#F5F5DC", "name": "Beige"},
            {"hex": "#E2725B", "name": "Terracotta"},
            {"hex": "#50C878", "name": "Emerald"},
            {"hex": "#E0115F", "name": "Ruby"},
            {"hex": "#0F52BA", "name": "Sapphire"},
            {"hex": "#006400", "name": "Deep Green"},
            {"hex": "#FF0000", "name": "True Red"},
            {"hex": "#E35335", "name": "Poppy Red"},
            {"hex": "#FF00FF", "name": "Magenta"},
            {"hex": "#950714", "name": "Cranberry"},
            {"hex": "#FFFDD0", "name": "Cream"},
            {"hex": "#FFFFF0", "name": "Ivory"},
            {"hex": "#FAF9F6", "name": "Soft White"},
            {"hex": "#FF69B4", "name": "Blue-based Pink"},
            {"hex": "#800080", "name": "Purple"},
            {"hex": "#E6E6FA", "name": "Soft Lavender"},
            {"hex": "#808000", "name": "Olive Green"},
            {"hex": "#8A9A5B", "name": "Moss Green"},
        ],

        "Brown": [
            {"hex": "#FF2400", "name": "Fiery Red"},
            {"hex": "#8A0253", "name": "Bold Berry"},
            {"hex": "#FF1493", "name": "Vivid Pink"},
            {"hex": "#808000", "name": "Olive Green"},
            {"hex": "#8A9A5B", "name": "Moss Green"},
            {"hex": "#228B22", "name": "Forest Green"},
            {"hex": "#00008B", "name": "Deep Blue"},
            {"hex": "#4169E1", "name": "Royal Blue"},
            {"hex": "#0047AB", "name": "Cobalt Blue"},
            {"hex": "#580F41", "name": "Deep Plum"},
            {"hex": "#800080", "name": "Rich Purple"},
            {"hex": "#CC5500", "name": "Burnt Orange"},
            {"hex": "#C19A6B", "name": "Camel"},
            {"hex": "#B7410E", "name": "Rust"}, 
            {"hex": "#F5F5DC", "name": "Beige"},
            {"hex": "#000000", "name": "Black"},
            {"hex": "#FFFFFF", "name": "White"},
            {"hex": "#8B4513", "name": "Brown"},
            {"hex": "#C68E17", "name": "Caramel"},
        ],

        "Dark": [
            {"hex": "#FF2400", "name": "Fiery Red"},
            {"hex": "#8A0253", "name": "Bold Berry"},
            {"hex": "#FF1493", "name": "Vivid Pink"},
            {"hex": "#808000", "name": "Olive Green"},
            {"hex": "#8A9A5B", "name": "Moss Green"},
            {"hex": "#228B22", "name": "Forest Green"},
            {"hex": "#00008B", "name": "Deep Blue"},
            {"hex": "#4169E1", "name": "Royal Blue"},
            {"hex": "#0047AB", "name": "Cobalt Blue"},
            {"hex": "#580F41", "name": "Deep Plum"},
            {"hex": "#800080", "name": "Rich Purple"},
            {"hex": "#CC5500", "name": "Burnt Orange"},
            {"hex": "#C19A6B", "name": "Camel"},
            {"hex": "#B7410E", "name": "Rust"},
            {"hex": "#381819", "name": "Espresso"},
            {"hex": "#3C1414", "name": "Rich Chocolate"},
            {"hex": "#F5F5DC", "name": "Beige"},
            {"hex": "#C68E17", "name": "Caramel"},
            {"hex": "#000000", "name": "Black"},
            {"hex": "#FFFFFF", "name": "White"},
            {"hex": "#808080", "name": "Gray"},
        ]

}

def get_avoid_colors():
    return {
        "Fair": [
            {"hex": "#F5F5DC", "name": "Beige"},
            {"hex": "#E6E6FA", "name": "Light Pastels"},
            {"hex": "#FF6347", "name": "Tomato Red"},
            {"hex": "#FFD700", "name": "Strong Yellow"},
            {"hex": "#FF4500", "name": "Bright Orange"},
            {"hex": "#FF00FF", "name": "Fluorescent Pink"},
            {"hex": "#39FF14", "name": "Neon Green"},
            {"hex": "#FFFF33", "name": "Neon Yellow"}
        ],
        "Light": [
            {"hex": "#FF007F", "name": "Bright Fluorescents"},
            {"hex": "#F5F5DC", "name": "Beige"},
            {"hex": "#FFFDD0", "name": "Cream"},
            {"hex": "#FFFF00", "name": "Strong Yellow"},
            {"hex": "#FF4500", "name": "Strong Orange"}
        ],
        "Medium": [
            {"hex": "#39FF14", "name": "Neon Green"},
            {"hex": "#FF073A", "name": "Neon Red"},
            {"hex": "#FFFF33", "name": "Neon Yellow"},
            {"hex": "#E6E6FA", "name": "Pale Lavender"},
            {"hex": "#E0FFFF", "name": "Pale Cyan"},
            {"hex": "#F8F8FF", "name": "Ghost White"},
            {"hex": "#FFDB58", "name": "Mustard Yellow"},
        ],
        "Olive": [
            {"hex": "#F5F5DC", "name": "Beige"},
            {"hex": "#483C32", "name": "Taupe"},
            {"hex": "#DCAE96", "name": "Dusty Rose"},
            {"hex": "#AFEEEE", "name": "Pale Cyan"},
            {"hex": "#E0FFFF", "name": "Icy Blue"},
            {"hex": "#F8F8FF", "name": "Ghost White"},
            {"hex": "#FFD700", "name": "Golden Yellow"},
            {"hex": "#FFDB58", "name": "Mustard"},
            {"hex": "#FF4500", "name": "Rust Orange"},
            {"hex": "#FF8C00", "name": "Bright Orange"},
            {"hex": "#39FF14", "name": "Neon Green"},
            {"hex": "#FFFF00", "name": "Neon Yellow"},
            {"hex": "#8B4513", "name": "Warm Brown"},
            {"hex": "#A0522D", "name": "Sienna"},
        ],
        "Brown": [
            {"hex": "#39FF14", "name": "Neon Green"},
            {"hex": "#FF073A", "name": "Neon Red"},
            {"hex": "#00FFFF", "name": "Electric Cyan"},
            {"hex": "#E6E6FA", "name": "Lavender"},
            {"hex": "#F8F8FF", "name": "Ghost White"},
            {"hex": "#FADADD", "name": "Pale Pink"},
            {"hex": "#3B2F2F", "name": "Muddy Brown"},
            {"hex": "#1C1C1C", "name": "Flat Black"},
            {"hex": "#FFFFE0", "name": "Light Yellow"},
        ],
        "Dark": [
            {"hex": "#FFFFE0", "name": "Pale Yellow"},
            {"hex": "#FFB6C1", "name": "Light Pink"},
            {"hex": "#AFEEEE", "name": "Ice Blue"},
            {"hex": "#E6E6FA", "name": "Pale Lilac"},
            {"hex": "#D2B48C", "name": "Tan"},
            {"hex": "#C3B091", "name": "Brown Beige"},
            {"hex": "#BC8F8F", "name": "Rosy Brown"},
            {"hex": "#3D2B1F", "name": "Dark Coffee Brown"},
            {"hex": "#4B3621", "name": "Chestnut Brown"},
            {"hex": "#39FF14", "name": "Neon Green"},
            {"hex": "#FF073A", "name": "Neon Red"},
            {"hex": "#00FFFF", "name": "Electric Cyan"},
            {"hex": "#C0C0C0", "name": "Silver"},
            {"hex": "#E0FFFF", "name": "Icy Blue"},
            {"hex": "#DCDCDC", "name": "Gainsboro"},
        ]
    }


# =====================================================
# UPLOAD LIMITS (P5) — /stone stays public
# =====================================================
# The frontend compresses photos to ~1 MB / 1200 px, so these limits leave
# plenty of headroom while bounding memory use. MAX_UPLOAD_BYTES is defined
# at the top of this file (also used by StoneRequestSizeLimit).
MAX_IMAGE_PIXELS = 40_000_000
UPLOAD_CHUNK_BYTES = 1024 * 1024

JPEG_MAGIC = b"\xff\xd8\xff"
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"


async def read_upload_limited(upload: UploadFile) -> bytes:
    """Read at most MAX_UPLOAD_BYTES; reject anything larger."""
    chunks = []
    total = 0
    while True:
        chunk = await upload.read(UPLOAD_CHUNK_BYTES)
        if not chunk:
            break
        total += len(chunk)
        if total > MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail="Image is too large. Please upload a photo under 10 MB."
            )
        chunks.append(chunk)
    return b"".join(chunks)


def validate_image_bytes(contents: bytes) -> None:
    """Check the actual content is a readable JPEG or PNG of sane size."""
    if not (contents.startswith(JPEG_MAGIC) or contents.startswith(PNG_MAGIC)):
        raise HTTPException(
            status_code=400,
            detail="Only JPG/PNG images are supported."
        )
    try:
        with Image.open(io.BytesIO(contents)) as img:
            if img.format not in ("JPEG", "PNG"):
                raise HTTPException(
                    status_code=400,
                    detail="Only JPG/PNG images are supported."
                )
            width, height = img.size
            if width * height > MAX_IMAGE_PIXELS:
                raise HTTPException(
                    status_code=400,
                    detail="Image dimensions are too large."
                )
            img.verify()
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(
            status_code=400,
            detail="The image could not be read. Please upload a valid JPG or PNG photo."
        )


@app.post("/stone")
async def process_image(
    image_file: UploadFile = File(...)
):

    temp_path = None
    try:

        if not (image_file.filename or "").lower().endswith(
            (".jpg", ".jpeg", ".png")
        ):

            raise HTTPException(
                status_code=400,
                detail="Only JPG/PNG images are supported."
            )

        contents = await read_upload_limited(image_file)

        validate_image_bytes(contents)

        # System temp directory instead of the working directory (P5);
        # always removed in the finally block below.
        temp_path = os.path.join(
            tempfile.gettempdir(),
            f"angelic_{uuid.uuid4().hex}.jpg"
        )

        with open(temp_path, "wb") as f:

            f.write(contents)

            f.flush()

            os.fsync(f.fileno())

        # =====================================================
        # FACE SHAPE PREDICTION
        # =====================================================

        print(
            "\n=============================="
        )

        print(
            "FACE SHAPE ANALYSIS STARTED"
        )

        print(
            "=============================="
        )

        try:

            landmark_result = extract_landmarks(
                temp_path
            )

            if landmark_result is None:

                raise Exception(
                    "Landmark extraction failed"
                )


            if face_shape_model is None:

                raise Exception(
                    "Face shape model not loaded"
                )

            if face_shape_scaler is None:

                raise Exception(
                    "Scaler not loaded"
                )

            if face_shape_pca is None:

                raise Exception(
                    "PCA not loaded"
                )

            if label_encoder is None:

                raise Exception(
                    "Label encoder not loaded"
                )

            raw_features = landmark_result[
                "features"
            ]

        
            EXPECTED_FEATURES = 108

            if len(raw_features) != EXPECTED_FEATURES:

                raise Exception(
                    f"Feature mismatch. "
                    f"Expected {EXPECTED_FEATURES}, "
                    f"got {len(raw_features)}"
                )

            # =====================================
            # SCALING
            # =====================================

            features_scaled = (
                face_shape_scaler.transform(
                    [raw_features]
                )
            )


            # =====================================
            # PCA
            # =====================================

            features_pca = (
                face_shape_pca.transform(
                    features_scaled
                )
            )

            # =====================================
            # PREDICTION
            # =====================================

            probabilities = (
                face_shape_model.predict_proba(
                    features_pca
                )[0]
            )

            sorted_indices = np.argsort(
                probabilities
            )[::-1]

            top1_idx = sorted_indices[0]
            top2_idx = sorted_indices[1]

            top1_conf = float(
                probabilities[top1_idx]
            )

            top2_conf = float(
                probabilities[top2_idx]
            )

            primary_shape = (
                label_encoder
                .inverse_transform([
                    top1_idx
                ])[0]
            )

            secondary_shape = (
                label_encoder
                .inverse_transform([
                    top2_idx
                ])[0]
            )

            confidence = round(
                top1_conf,
                4
            )

            # =====================================
            # FINAL DECISION
            # =====================================

            if top1_conf < 0.35:

                face_shape = (
                    f"Mixed "
                    f"({primary_shape}/"
                    f"{secondary_shape})"
                )

            else:

                face_shape = primary_shape

        except Exception as e:

            print(
                "\n=============================="
            )

            print(
                "FACE SHAPE ERROR"
            )

            print(
                "=============================="
            )

            print(str(e))

            traceback.print_exc()

            face_shape = "Undetected"

            primary_shape = "Unknown"

            secondary_shape = "Unknown"

            confidence = 0.0


        # =====================================================
        # SKIN TONE LOGIC 
        # =====================================================

        full_result = stone.process(
            temp_path
        )

        print(full_result)

        faces = full_result.get(
            "faces",
            []
        )

        if not faces:

            raise HTTPException(

                status_code=400,

                detail=(
                    "No face detected. "
                    "Please upload a clear image."
                )
            )

        face = faces[0]

        accuracy = float(
            face.get("accuracy", 0)
        )

        face_id = face.get(
            "face_id",
            0
        )

        if accuracy < 75 and face_id == 1:

            os.remove(temp_path)

            raise HTTPException(
                status_code=400,
                detail=(
                    "Face detected, "
                    "but confidence too low."
                )
            )

        elif face_id != 1 and face_id != 'NA':

            os.remove(temp_path)

            raise HTTPException(
                status_code=400,
                detail=(
                    "Multiple faces detected. "
                    "Please upload an image "
                    "with a single face."
                )
            )

        elif face_id == 'NA':

            os.remove(temp_path)

            raise HTTPException(
                status_code=400,
                detail=(
                    "No valid face detected "
                    "in the image. "
                    "Please upload an image "
                    "with a single and clear face."
                )
            )

        hex_color = face.get(
            "skin_tone",
            "#ffffff"
        )

        tone_label = face.get(
            "tone_label",
            "Unknown"
        )

        face_id = face.get(
            "face_id",
            "Unknown"
        )

        tone_info = map_tone_label_to_season(
            tone_label
        )

        tone_season = tone_info["season"]

        tone_undertone = tone_info["undertone"]

        skin_tone_label = hex_to_skin_tone(
            hex_color
        )

        color_sets = (
            map_undertone_season_to_colors(
                skin_tone_label
            )
        )

        return JSONResponse(
            content={

                "skin_tone": hex_color,

                "tone_label": tone_label,

                "hex": hex_color,

                "tone_info": tone_info,

                "tone_season": tone_season,

                "tone_undertone": tone_undertone,

                "confidence": accuracy,

                "face_id": face_id,

                "skin_tone_label": skin_tone_label,

                "face_shape": face_shape,

                "primary_face_shape":
                    primary_shape,

                "secondary_face_shape":
                    secondary_shape,

                "face_shape_confidence": round(
                    confidence,
                    4
                ),

                "suitable_colors":
                    color_sets["suitable"],

                "avoid_colors":
                    color_sets["avoid"],
            }
        )

    except HTTPException as e:

        raise e

    except Exception as e:

        print("\n===== FULL ERROR =====")

        traceback.print_exc()

        print("======================\n")

        # Details stay in the server log (P5).
        raise HTTPException(

            status_code=500,

            detail="Analysis failed. Please try again."
        )

    finally:

        if temp_path and os.path.exists(temp_path):

            os.remove(temp_path)