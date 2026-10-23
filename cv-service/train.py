from ultralytics import YOLO

if __name__ == "__main__":
    # Load pretrained YOLOv11 Nano model
    model = YOLO("yolo11n.pt")
    
    # Start training on Nagar Nivaran dataset
    model.train(
        data="datasets/data.yaml",
        epochs=50,
        imgsz=640,
        project="runs",
        name="multi_class_yolo11"
    )
