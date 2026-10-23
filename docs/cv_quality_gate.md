# Front-End Note: Quality Gate

Check `quality_rejected` boolean in the prediction response.

If `quality_rejected` is `true`, no YOLO detection ran. Display the `message` field (e.g., "Photo is too blurry. Please retake a sharper photo.") to the user.