import argparse
import os
import cv2
import numpy as np


def analyze_directory(folder_path: str):
    """Prints blur score and average brightness for all images in a given folder."""
    if not os.path.exists(folder_path):
        print(f"Error: Folder '{folder_path}' does not exist.")
        return

    print(f"{'Filename':<35} | {'Blur Score':<12} | {'Brightness':<12}")
    print("-" * 65)

    for file_name in os.listdir(folder_path):
        file_path = os.path.join(folder_path, file_name)
        if not file_name.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
            continue

        img = cv2.imread(file_path)
        if img is None:
            continue

        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        blur_score = cv2.Laplacian(gray, cv2.CV_64F).var()
        brightness = np.mean(gray)

        print(f"{file_name:<35} | {blur_score:<12.2f} | {brightness:<12.2f}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Analyze image blur and brightness metrics for threshold tuning.")
    parser.add_argument("--folder", type=str, required=True, help="Path to folder containing sample images.")
    args = parser.parse_args()

    analyze_directory(args.folder)