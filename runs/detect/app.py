import streamlit as st
from ultralytics import YOLO
from PIL import Image

# Load trained YOLO11 model
model = YOLO(r"C:\Nagar Nivaran\runs\detect\train-2\weights\best.pt")

st.title("Nagar Nivaran")
st.subheader("AI-Based Pothole Detection")

uploaded_file = st.file_uploader(
    "Upload a road image",
    type=["jpg", "jpeg", "png"]
)

if uploaded_file is not None:

    image = Image.open(uploaded_file)

    st.image(image, caption="Uploaded Road Image")

    if st.button("Detect Pothole"):

        results = model(image)

        result_image = results[0].plot()

        st.image(
            result_image,
            caption="Pothole Detection Result"
        )

        if len(results[0].boxes) > 0:
            st.success("Pothole detected!")
        else:
            st.info("No pothole detected.")