from __future__ import annotations

import base64
import io
import logging
from typing import Any

import httpx
from PIL import Image

from app.config import Settings
from app.schemas import VisualAttributes

logger = logging.getLogger("reclaim.models")

# Curated zero-shot attribute banks evaluated by CLIP image-text similarity
OBJECT_LABELS = [
    "a backpack or rucksack",
    "a wireless earbuds charging case",
    "a smartphone",
    "a laptop charger or power cable",
    "a water bottle or flask",
    "a spiral notebook or textbook",
    "a set of keys with a keychain",
    "a university student ID card",
    "eyeglasses or sunglasses",
    "a wallet or cardholder",
    "a jacket or hoodie",
]

COLOR_LABELS = [
    "black",
    "navy blue",
    "dark grey",
    "white",
    "silver",
    "red",
    "dark green",
    "brown tortoiseshell",
    "beige",
]

MATERIAL_LABELS = [
    "matte nylon or canvas fabric",
    "brushed stainless steel or metal",
    "glossy plastic",
    "leather or faux leather",
    "paper or cardboard",
    "clear silicone or TPU",
]

SHAPE_LABELS = [
    "rectangular padded pack",
    "cylindrical bottle",
    "compact rounded case",
    "flat slim rectangle",
    "ring of metal keys",
    "framed eyewear",
]

MARK_LABELS = [
    "stickers or decals on the surface",
    "visible scratches or scuffs",
    "a front zippered pocket",
    "a fabric tag or lanyard",
    "a protective clear case",
    "a clipped pen or accessory",
    "plain minimal surface with no obvious stickers",
]

BRAND_LABELS = [
    "Nike",
    "Adidas",
    "JanSport",
    "Herschel",
    "Apple",
    "Hydro Flask",
    "Anker",
    "Unbranded or generic",
]


class ModelRuntime:
    """Manages CLIP and Sentence-Transformer inference locally or via HF Inference API."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._clip_model: Any = None
        self._clip_processor: Any = None
        self._clip_failed = False
        self._text_model: Any = None
        self._text_failed = False

    def _load_image(self, image_url: str | None, image_base64: str | None) -> Image.Image | None:
        if image_base64:
            raw = image_base64.split(",")[-1]
            data = base64.b64decode(raw)
            return Image.open(io.BytesIO(data)).convert("RGB")
        if image_url:
            with httpx.Client(timeout=20.0, follow_redirects=True) as client:
                resp = client.get(image_url)
                resp.raise_for_status()
                return Image.open(io.BytesIO(resp.content)).convert("RGB")
        return None

    def _ensure_local_clip(self) -> bool:
        if self._clip_model is not None:
            return True
        if self._clip_failed or self.settings.ai_inference_mode == "hf_api":
            return False
        try:
            from transformers import CLIPModel, CLIPProcessor

            self._clip_processor = CLIPProcessor.from_pretrained(self.settings.clip_model_id)
            self._clip_model = CLIPModel.from_pretrained(self.settings.clip_model_id)
            self._clip_model.eval()
            return True
        except Exception as exc:
            logger.warning("Local CLIP unavailable (%s); checking HF Inference API.", exc)
            self._clip_failed = True
            return False

    def _ensure_local_text(self) -> bool:
        if self._text_model is not None:
            return True
        if self._text_failed or self.settings.ai_inference_mode == "hf_api":
            return False
        try:
            from sentence_transformers import SentenceTransformer

            self._text_model = SentenceTransformer(self.settings.text_embedding_model_id)
            return True
        except Exception as exc:
            logger.warning("Local SentenceTransformer unavailable (%s); checking HF Inference API.", exc)
            self._text_failed = True
            return False

    def encode_text(self, text: str) -> tuple[list[float] | None, str | None]:
        cleaned = text.strip()
        if not cleaned:
            return None, "Empty text input."

        if self._ensure_local_text():
            vec = self._text_model.encode(cleaned, normalize_embeddings=True)
            return [float(x) for x in vec.tolist()], None

        if self.settings.hf_token:
            try:
                from huggingface_hub import InferenceClient

                client = InferenceClient(token=self.settings.hf_token)
                result = client.feature_extraction(cleaned, model=self.settings.text_embedding_model_id)
                arr = result.tolist() if hasattr(result, "tolist") else list(result)
                # Normalize 1D vector
                if arr and isinstance(arr[0], list):
                    arr = arr[0]
                norm = sum(x * x for x in arr) ** 0.5 or 1.0
                return [float(x / norm) for x in arr], None
            except Exception as exc:
                return None, f"HF text embedding failed: {exc}"

        return None, "Text embedding model unavailable locally and HF_TOKEN is not configured."

    def analyze_image(
        self,
        image_url: str | None,
        image_base64: str | None,
        title: str,
        category: str,
        description: str,
    ) -> tuple[list[float] | None, VisualAttributes | None, str | None]:
        if not image_url and not image_base64:
            return None, None, None

        try:
            pil_image = self._load_image(image_url, image_base64)
        except Exception as exc:
            return None, None, f"Failed to load image for CLIP analysis: {exc}"

        if pil_image is None:
            return None, None, None

        if self._ensure_local_clip():
            import torch

            inputs = self._clip_processor(images=pil_image, return_tensors="pt")
            with torch.no_grad():
                img_features = self._clip_model.get_image_features(**inputs)
                img_features = img_features / img_features.norm(p=2, dim=-1, keepdim=True)
            embedding = [float(x) for x in img_features[0].tolist()]

            attrs = self._zero_shot_attributes_local(pil_image, img_features)
            return embedding, attrs, None

        if self.settings.hf_token:
            # HF Inference API feature-extraction / zero-shot fallback
            try:
                buf = io.BytesIO()
                pil_image.save(buf, format="JPEG", quality=90)
                img_bytes = buf.getvalue()
                headers = {"Authorization": f"Bearer {self.settings.hf_token}"}
                with httpx.Client(timeout=25.0) as client:
                    # Zero-shot image classification via HF Router for visual attributes
                    candidate_labels = OBJECT_LABELS + COLOR_LABELS[:5] + MARK_LABELS[:4]
                    resp = client.post(
                        f"https://router.huggingface.co/hf-inference/models/{self.settings.clip_model_id}",
                        headers=headers,
                        json={
                            "inputs": base64.b64encode(img_bytes).decode("ascii"),
                            "parameters": {"candidate_labels": candidate_labels[:10]},
                        },
                    )
                    if resp.status_code == 200:
                        scores = resp.json()
                        top_obj = scores[0]["label"] if isinstance(scores, list) and scores else title
                        return None, VisualAttributes(
                            mainObject=top_obj,
                            primaryColor="unknown",
                            secondaryColors=[],
                            shape="standard",
                            material="unspecified",
                            brand=None,
                            distinctiveMarks=[],
                            accessories=[],
                            confidence=float(scores[0]["score"]) if isinstance(scores, list) and scores else 0.5,
                            model=f"{self.settings.clip_model_id} (hf-inference)",
                        ), "HF Inference API returned classification; raw 512-d CLIP vector requires local CLIP weights."
            except Exception as exc:
                return None, None, f"HF CLIP inference failed: {exc}"

        return None, None, "CLIP model unavailable locally and HF_TOKEN is not configured."

    def _score_prompts(self, img_features: Any, prompts: list[str]) -> list[tuple[str, float]]:
        import torch

        text_inputs = self._clip_processor(text=prompts, return_tensors="pt", padding=True)
        with torch.no_grad():
            text_features = self._clip_model.get_text_features(**text_inputs)
            text_features = text_features / text_features.norm(p=2, dim=-1, keepdim=True)
            sims = (img_features @ text_features.T)[0]
            probs = torch.softmax(sims * 100.0, dim=0)
        return sorted(
            [(label, float(prob)) for label, prob in zip(prompts, probs.tolist())],
            key=lambda x: x[1],
            reverse=True,
        )

    def _zero_shot_attributes_local(self, _pil_image: Image.Image, img_features: Any) -> VisualAttributes:
        obj_ranked = self._score_prompts(img_features, [f"a photo of {lbl}" for lbl in OBJECT_LABELS])
        color_ranked = self._score_prompts(img_features, [f"an item that is {c} in color" for c in COLOR_LABELS])
        mat_ranked = self._score_prompts(img_features, [f"an item made of {m}" for m in MATERIAL_LABELS])
        shape_ranked = self._score_prompts(img_features, [f"a {s}" for s in SHAPE_LABELS])
        mark_ranked = self._score_prompts(img_features, [f"an item featuring {m}" for m in MARK_LABELS])
        brand_ranked = self._score_prompts(img_features, [f"a {b} brand item" for b in BRAND_LABELS])

        main_object = obj_ranked[0][0].replace("a photo of ", "")
        primary_color = color_ranked[0][0].replace("an item that is ", "").replace(" in color", "")
        secondary = [
            lbl.replace("an item that is ", "").replace(" in color", "")
            for lbl, prob in color_ranked[1:3]
            if prob >= 0.14
        ]
        material = mat_ranked[0][0].replace("an item made of ", "")
        shape = shape_ranked[0][0].replace("a ", "", 1)

        marks = [
            lbl.replace("an item featuring ", "")
            for lbl, prob in mark_ranked[:3]
            if prob >= 0.16 and "plain minimal surface" not in lbl
        ]
        accessories = [m for m in marks if any(k in m for k in ("tag", "lanyard", "pen", "case"))]
        brand_top, brand_prob = brand_ranked[0]
        brand_clean = brand_top.replace("a ", "").replace(" brand item", "")
        brand = None if ("Unbranded" in brand_clean or brand_prob < 0.35) else brand_clean

        return VisualAttributes(
            mainObject=main_object,
            primaryColor=primary_color,
            secondaryColors=secondary,
            shape=shape,
            material=material,
            brand=brand,
            distinctiveMarks=marks,
            accessories=accessories,
            confidence=round(obj_ranked[0][1], 3),
            model=self.settings.clip_model_id,
        )
