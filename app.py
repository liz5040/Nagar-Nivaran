import streamlit as st
from ultralytics import YOLO
from PIL import Image

# ---------------------------------------------------
# LOAD TRAINED YOLO11 MODEL
# ---------------------------------------------------

import os

MODEL_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "runs", "detect", "train-2", "weights", "best.pt")
model = YOLO(MODEL_PATH)

# ---------------------------------------------------
# PAGE CONFIGURATION
# ---------------------------------------------------

st.set_page_config(
    page_title="Nagar Nivaran",
    page_icon="🏙️",
    layout="centered"
)

st.title("🏙️ Nagar Nivaran")
st.subheader("AI-Assisted Civic Issue Reporting Platform")

st.write(
    "Upload an image of a road to detect potholes, "
    "estimate severity, and prepare a civic complaint."
)

# ---------------------------------------------------
# IMAGE UPLOAD
# ---------------------------------------------------

uploaded_file = st.file_uploader(
    "📷 Upload a road image",
    type=["jpg", "jpeg", "png"]
)

# ---------------------------------------------------
# PROCESS IMAGE
# ---------------------------------------------------

if uploaded_file is not None:

    image = Image.open(uploaded_file)

    st.image(
        image,
        caption="Uploaded Road Image",
        use_container_width=True
    )

    # ---------------------------------------------------
    # DETECTION BUTTON
    # ---------------------------------------------------

    if st.button("🔍 Detect Pothole", use_container_width=True):

        results = model(image)
        result = results[0]

        # ---------------------------------------------------
        # DISPLAY YOLO DETECTION
        # ---------------------------------------------------

        result_image = result.plot()

        st.image(
            result_image,
            caption="YOLO11 Pothole Detection",
            use_container_width=True
        )

        # ---------------------------------------------------
        # CHECK DETECTION
        # ---------------------------------------------------

        if len(result.boxes) > 0:

            st.success("✅ Pothole detected!")

            # ---------------------------------------------------
            # IMAGE DIMENSIONS
            # ---------------------------------------------------

            image_width, image_height = image.size
            image_area = image_width * image_height

            # ---------------------------------------------------
            # USE LARGEST DETECTED POTHOLE
            # ---------------------------------------------------

            largest_area = 0
            best_box = None

            for box in result.boxes:

                x1, y1, x2, y2 = box.xyxy[0].tolist()

                box_width = x2 - x1
                box_height = y2 - y1

                pothole_area = box_width * box_height

                if pothole_area > largest_area:
                    largest_area = pothole_area
                    best_box = box

            # ---------------------------------------------------
            # AREA PERCENTAGE
            # ---------------------------------------------------

            area_percentage = (
                largest_area / image_area
            ) * 100

            st.write(
                f"**Detected pothole area:** "
                f"{area_percentage:.2f}% of image"
            )

            # ---------------------------------------------------
            # SEVERITY ESTIMATION
            # ---------------------------------------------------

            if area_percentage < 5:

                severity = "LOW"

            elif area_percentage < 15:

                severity = "MEDIUM"

            else:

                severity = "HIGH"

            st.subheader("📊 Severity Estimation")

            if severity == "LOW":

                st.info("🟢 LOW Severity")

            elif severity == "MEDIUM":

                st.warning("🟠 MEDIUM Severity")

            else:

                st.error("🔴 HIGH Severity")

            # ---------------------------------------------------
            # CONFIDENCE
            # ---------------------------------------------------

            confidence = float(best_box.conf[0])

            st.write(
                f"**Detection confidence:** "
                f"{confidence:.2f}"
            )

            # ---------------------------------------------------
            # COMPLAINT DETAILS
            # ---------------------------------------------------

            st.divider()

            st.subheader("📝 Civic Complaint Details")

            location = st.text_input(
                "📍 Enter Location",
                placeholder="Example: Perumbavoor, Kerala"
            )

            description = st.text_area(
                "Describe the issue",
                placeholder=(
                    "Example: Large pothole on the main road "
                    "causing difficulty for vehicles."
                )
            )

            # ---------------------------------------------------
            # JURISDICTION ROUTING
            # ---------------------------------------------------

            st.subheader("🏛️ Jurisdiction Routing")

            if location:

                location_lower = location.lower()

                if "perumbavoor" in location_lower:

                    authority = "Perumbavoor Municipality"

                elif "kochi" in location_lower:

                    authority = "Kochi Municipal Corporation"

                elif "aluva" in location_lower:

                    authority = "Aluva Municipality"

                else:

                    authority = "Relevant Local Municipality"

                st.info(
                    f"Complaint will be routed to: "
                    f"**{authority}**"
                )

            # ---------------------------------------------------
            # SUBMIT COMPLAINT
            # ---------------------------------------------------

            if st.button(
                "🚨 Submit Civic Complaint",
                use_container_width=True
            ):

                if location and description:

                    st.success(
                        "✅ Complaint prepared successfully!"
                    )

                    st.divider()

                    st.subheader("📋 Complaint Summary")

                    st.write(
                        "**Issue:** Pothole"
                    )

                    st.write(
                        f"**Severity:** {severity}"
                    )

                    st.write(
                        f"**Confidence:** "
                        f"{confidence:.2f}"
                    )

                    st.write(
                        f"**Location:** {location}"
                    )

                    st.write(
                        f"**Description:** {description}"
                    )

                    if "authority" in locals():

                        st.write(
                            f"**Assigned Authority:** "
                            f"{authority}"
                        )

                else:

                    st.warning(
                        "⚠️ Please enter both location "
                        "and issue description."
                    )

        else:

            st.info(
                "ℹ️ No pothole detected in this image."
            )