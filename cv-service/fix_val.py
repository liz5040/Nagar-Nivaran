import os
import shutil

train_img_dir = "datasets/train/images"
train_lbl_dir = "datasets/train/labels"
val_img_dir = "datasets/val/images"
val_lbl_dir = "datasets/val/labels"

os.makedirs(val_img_dir, exist_ok=True)
os.makedirs(val_lbl_dir, exist_ok=True)

images = os.listdir(train_img_dir)
if len(os.listdir(val_img_dir)) == 0 and len(images) > 0:
    # Move 10% of train images to val
    num_val = max(1, int(len(images) * 0.1))
    val_samples = images[:num_val]
    
    for img in val_samples:
        lbl = os.path.splitext(img)[0] + ".txt"
        shutil.move(os.path.join(train_img_dir, img), os.path.join(val_img_dir, img))
        if os.path.exists(os.path.join(train_lbl_dir, lbl)):
            shutil.move(os.path.join(train_lbl_dir, lbl), os.path.join(val_lbl_dir, lbl))
            
    print(f"Moved {num_val} images to validation split.")
else:
    print(f"Validation images available: {len(os.listdir(val_img_dir))}")
