import asyncio
from PIL import Image
from fastapi import UploadFile
from main import detect_pothole
from embeddings import extract_image_embedding, compute_cosine_similarity

async def get_upload_file(filepath: str):
    f = open(filepath, "rb")
    return UploadFile(filename=filepath, file=f)

async def test_repair_workflow():
    before_path = 'sharp.jpg'
    after_path = 'smooth_road.jpg'

    print('--- 1. POTHOLE DETECTION CHECK ---')
    before_upload = await get_upload_file(before_path)
    after_upload = await get_upload_file(after_path)

    res_before = await detect_pothole(before_upload)
    res_after = await detect_pothole(after_upload)

    await before_upload.close()
    await after_upload.close()

    detections_before = res_before.get('detections', []) if isinstance(res_before, dict) else getattr(res_before, 'detections', [])
    detections_after = res_after.get('detections', []) if isinstance(res_after, dict) else getattr(res_after, 'detections', [])

    print(f"Before Repair ({before_path}): {len(detections_before)} potholes detected")
    print(f"After Repair ({after_path}): {len(detections_after)} potholes detected")

    # 2. Visual Embedding Similarity Check
    print('\n--- 2. LOCATION SIMILARITY CHECK ---')
    img_before = Image.open(before_path)
    img_after = Image.open(after_path)

    emb_before = extract_image_embedding(img_before)
    emb_after = extract_image_embedding(img_after)

    similarity_score = compute_cosine_similarity(emb_before, emb_after)
    print(f"Location Similarity Score: {similarity_score:.4f}")

    # 3. Overall Verification Verdict (Setting threshold to 0.50 for cross-image similarity)
    potholes_cleared = len(detections_after) == 0
    location_matched = similarity_score > 0.50

    if potholes_cleared and location_matched:
        print('\nVerdict: REPAIR VERIFIED (Pothole cleared & Location matches)')
    else:
        print(f'\nVerdict: REPAIR NOT VERIFIED (Cleared: {potholes_cleared}, Location Match: {location_matched})')

if __name__ == '__main__':
    asyncio.run(test_repair_workflow())
