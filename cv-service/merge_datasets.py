import os
import shutil
import glob

# Current working directory
base_dir = os.getcwd()
dest_dir = os.path.join(base_dir, "datasets")

# Look for subdirectories containing train/images or train/labels
found_folders = []
for item in os.listdir(base_dir):
    full_path = os.path.join(base_dir, item)
    if os.path.isdir(full_path) and item != "datasets":
        if os.path.exists(os.path.join(full_path, "train")):
            found_folders.append(item)

print(f"Found dataset folders: {found_folders}")

if not found_folders:
    print("No raw dataset folders found with train/ subdirectories.")
    print("Please place your downloaded Roboflow folders inside C:\\Nagar Nivaran\\cv-service\\")
else:
    for idx, folder in enumerate(found_folders):
        print(f"Mapping folder \"{folder}\" -> Class ID {idx}")
        for split in ["train", "valid", "test"]:
            src_img_dir = os.path.join(base_dir, folder, split, "images")
            src_lbl_dir = os.path.join(base_dir, folder, split, "labels")
            
            target_split = "val" if split == "valid" else split
            dest_img_dir = os.path.join(dest_dir, target_split, "images")
            dest_lbl_dir = os.path.join(dest_dir, target_split, "labels")
            
            os.makedirs(dest_img_dir, exist_ok=True)
            os.makedirs(dest_lbl_dir, exist_ok=True)
            
            if os.path.exists(src_img_dir):
                for img in os.listdir(src_img_dir):
                    shutil.copy(os.path.join(src_img_dir, img), os.path.join(dest_img_dir, f"{folder}_{img}"))
                    
            if os.path.exists(src_lbl_dir):
                for lbl in os.listdir(src_lbl_dir):
                    if not lbl.endswith(".txt"):
                        continue
                    src_lbl_path = os.path.join(src_lbl_dir, lbl)
                    dest_lbl_path = os.path.join(dest_lbl_dir, f"{folder}_{lbl}")
                    
                    with open(src_lbl_path, "r") as f:
                        lines = f.readlines()
                        
                    remapped_lines = []
                    for line in lines:
                        parts = line.strip().split()
                        if len(parts) > 0:
                            parts[0] = str(idx)  # Map to index
                            remapped_lines.append(" ".join(parts) + "\n")
                            
                    with open(dest_lbl_path, "w") as f:
                        f.writelines(remapped_lines)

    print("Dataset merging complete!")
