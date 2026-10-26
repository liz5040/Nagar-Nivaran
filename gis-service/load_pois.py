"""
load_pois.py -- Build comprehensive Kerala POI dataset, export to JSON/GeoJSON, and load into PostGIS.

Usage:
    # Build complete Kerala POI dataset (curated + OSM) and save to data/kerala_pois.json
    python load_pois.py --skip-osm
    python load_pois.py --districts ernakulam,thrissur,thiruvananthapuram

What it does:
  1. Compiles a comprehensive dataset of Kerala high-risk facilities:
     - Apex Medical Colleges, General Hospitals, Taluk Hospitals, Community Health Centres
     - 108 Emergency Ambulance Hubs & Fire & Rescue Stations
     - Major Technical Institutes & Universities (MITS Puthencruz, Rajagiri Valley, CUSAT, CET, NIT, etc.)
     - Primary Schools, High Schools, and ICDS Anganwadi centers in urban and suburban corridors
  2. Queries OpenStreetMap Overpass API for real nearby POIs if network allows.
  3. Deduplicates POIs and writes to:
     - `gis-service/data/kerala_pois.json` (loaded automatically by main.py offline fallback)
     - `gis-service/data/kerala_pois.geojson`
  4. If PostGIS is online, loads them into the `pois` table with spatial GiST indexing.
"""

import os
import sys
import json
import time
import argparse
import requests
from shapely.geometry import Point

# Ensure stdout handles UTF-8 on Windows cp1252 console
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
POIS_JSON_PATH = os.path.join(DATA_DIR, "kerala_pois.json")
POIS_GEOJSON_PATH = os.path.join(DATA_DIR, "kerala_pois.geojson")
DB_URL = "postgresql+psycopg2://nn_user:nn_pass@localhost:5432/nagar_nivaran"

# ─────────────────────────────────────────────────────────────────────────────
# Curated High-Risk POIs Across Kerala (14 Districts + Suburban & Academic Hubs)
# ─────────────────────────────────────────────────────────────────────────────
CURATED_KERALA_POIS = [
    # ── 1. Kasaragod ─────────────────────────────────────────────────────────
    {"name": "General Hospital Kasaragod", "district": "Kasaragod", "type": "hospital", "category": "emergency", "lat": 12.5080, "lon": 74.9870, "rationale": "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"},
    {"name": "Govt Medical College Hospital Kasaragod, Ukkinadka", "district": "Kasaragod", "type": "hospital", "category": "emergency", "lat": 12.5510, "lon": 75.0450, "rationale": "Apex Tertiary Care Corridor: critical patient ambulance transfer"},
    {"name": "Family Health Centre Mogral Puthur", "district": "Kasaragod", "type": "clinic", "category": "emergency", "lat": 12.5520, "lon": 74.9720, "rationale": "Emergency & Healthcare Route: primary patient transport corridor"},
    {"name": "108 Emergency Ambulance Station, Vidyanagar Junction", "district": "Kasaragod", "type": "ambulance_station", "category": "emergency", "lat": 12.5190, "lon": 75.0020, "rationale": "Ambulance Emergency Dispatch Base: rapid response vehicle route"},
    {"name": "Kasaragod Fire & Rescue Station, Nullippady", "district": "Kasaragod", "type": "fire_station", "category": "emergency", "lat": 12.5120, "lon": 74.9920, "rationale": "Fire & Rescue Route: delays risk property and life"},
    {"name": "Govt Higher Secondary School Kasaragod", "district": "Kasaragod", "type": "school", "category": "education_child_safety", "lat": 12.5060, "lon": 74.9890, "rationale": "Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours"},
    {"name": "Govt College Kasaragod, Vidyanagar", "district": "Kasaragod", "type": "college", "category": "education_child_safety", "lat": 12.5220, "lon": 75.0080, "rationale": "Student Safety: heavy two-wheeler and pedestrian commuter traffic"},
    {"name": "Central University of Kerala, Periye", "district": "Kasaragod", "type": "college", "category": "education_child_safety", "lat": 12.3940, "lon": 75.0910, "rationale": "University Campus: high density student transit corridor"},
    {"name": "ICDS Anganwadi Centre 03, Nullippady", "district": "Kasaragod", "type": "anganwadi", "category": "education_child_safety", "lat": 12.5150, "lon": 74.9980, "rationale": "Childcare Safety Zone: toddlers and mothers frequenting access roads"},

    # ── 2. Kannur ────────────────────────────────────────────────────────────
    {"name": "District Hospital Kannur", "district": "Kannur", "type": "hospital", "category": "emergency", "lat": 11.8710, "lon": 75.3720, "rationale": "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"},
    {"name": "Govt Medical College Kannur, Pariyaram", "district": "Kannur", "type": "hospital", "category": "emergency", "lat": 12.0620, "lon": 75.2980, "rationale": "Apex Trauma Care & Medical College Hospital corridor"},
    {"name": "Urban Primary Health Centre Thana", "district": "Kannur", "type": "clinic", "category": "emergency", "lat": 11.8620, "lon": 75.3810, "rationale": "Emergency & Healthcare Route: outpatient and maternal clinic access"},
    {"name": "108 Emergency Ambulance Base, Caltex Junction", "district": "Kannur", "type": "ambulance_station", "category": "emergency", "lat": 11.8730, "lon": 75.3740, "rationale": "Ambulance Emergency Dispatch Base: arterial trauma response corridor"},
    {"name": "Kannur Fire & Rescue Station, South Bazaar", "district": "Kannur", "type": "fire_station", "category": "emergency", "lat": 11.8760, "lon": 75.3770, "rationale": "Fire & Rescue Route: high-priority heavy vehicle passage"},
    {"name": "Govt Model Higher Secondary School Kannur", "district": "Kannur", "type": "school", "category": "education_child_safety", "lat": 11.8720, "lon": 75.3690, "rationale": "Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours"},
    {"name": "Govt College of Engineering Kannur (GCEK)", "district": "Kannur", "type": "college", "category": "education_child_safety", "lat": 11.9540, "lon": 75.3850, "rationale": "Engineering College Campus: heavy pedestrian, bike and bus movement"},
    {"name": "Krishna Menon Memorial Govt Women's College", "district": "Kannur", "type": "college", "category": "education_child_safety", "lat": 11.8590, "lon": 75.3820, "rationale": "Student Safety: high pedestrian and two-wheeler movement"},
    {"name": "ICDS Anganwadi Centre 15, Thana Ward", "district": "Kannur", "type": "anganwadi", "category": "education_child_safety", "lat": 11.8630, "lon": 75.3790, "rationale": "Childcare Safety Zone: young children and parents during morning drop-offs"},

    # ── 3. Wayanad ───────────────────────────────────────────────────────────
    {"name": "General Hospital Kalpetta", "district": "Wayanad", "type": "hospital", "category": "emergency", "lat": 11.6080, "lon": 76.0840, "rationale": "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"},
    {"name": "Govt Medical College Wayanad, Mananthavady", "district": "Wayanad", "type": "hospital", "category": "emergency", "lat": 11.8020, "lon": 76.0040, "rationale": "District Tertiary Care Center: mountain road emergency casualty route"},
    {"name": "Family Health Centre Kainatty", "district": "Wayanad", "type": "clinic", "category": "emergency", "lat": 11.6180, "lon": 76.0790, "rationale": "Healthcare Clinic Zone: essential hill-tract patient transport route"},
    {"name": "108 Emergency Ambulance Rescue Base, Kalpetta", "district": "Wayanad", "type": "ambulance_station", "category": "emergency", "lat": 11.6060, "lon": 76.0820, "rationale": "Ambulance Emergency Dispatch Base: rapid hill-station casualty transit"},
    {"name": "Kalpetta Fire & Rescue Station, Pinangode Road", "district": "Wayanad", "type": "fire_station", "category": "emergency", "lat": 11.6110, "lon": 76.0870, "rationale": "Fire & Emergency Rescue Route: lifeline mountain road"},
    {"name": "Govt Higher Secondary School Kalpetta", "district": "Wayanad", "type": "school", "category": "education_child_safety", "lat": 11.6070, "lon": 76.0850, "rationale": "Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours"},
    {"name": "WMO Arts & Science College, Muttil", "district": "Wayanad", "type": "college", "category": "education_child_safety", "lat": 11.6370, "lon": 76.1180, "rationale": "Student Safety: arterial college student commute route"},
    {"name": "ICDS Anganwadi Centre 09, Kalpetta Town", "district": "Wayanad", "type": "anganwadi", "category": "education_child_safety", "lat": 11.6090, "lon": 76.0860, "rationale": "Childcare Safety Zone: infant welfare centre road corridor"},

    # ── 4. Kozhikode ─────────────────────────────────────────────────────────
    {"name": "Govt Medical College Hospital Kozhikode", "district": "Kozhikode", "type": "hospital", "category": "emergency", "lat": 11.2720, "lon": 75.8360, "rationale": "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"},
    {"name": "Baby Memorial Hospital Kozhikode", "district": "Kozhikode", "type": "hospital", "category": "emergency", "lat": 11.2595, "lon": 75.7950, "rationale": "Apex Trauma Care: high frequency patient transport route"},
    {"name": "National Institute of Technology Calicut (NITC)", "district": "Kozhikode", "type": "college", "category": "education_child_safety", "lat": 11.3210, "lon": 75.9330, "rationale": "National Institute Campus: thousands of students, cycles and transit vehicles"},
    {"name": "Indian Institute of Management Kozhikode (IIMK)", "district": "Kozhikode", "type": "college", "category": "education_child_safety", "lat": 11.2880, "lon": 75.8770, "rationale": "Academic Campus: daily student and faculty commute corridor"},
    {"name": "Urban Family Health Centre Mavoor Road", "district": "Kozhikode", "type": "clinic", "category": "emergency", "lat": 11.2590, "lon": 75.7920, "rationale": "Emergency & Healthcare Route: bustling urban medical corridor"},
    {"name": "108 Emergency Ambulance Trauma Hub, Medical College", "district": "Kozhikode", "type": "ambulance_station", "category": "emergency", "lat": 11.2725, "lon": 75.8355, "rationale": "Ambulance Emergency Dispatch Base: Northern Kerala tertiary casualty hub"},
    {"name": "Beach Fire & Rescue Station Kozhikode", "district": "Kozhikode", "type": "fire_station", "category": "emergency", "lat": 11.2610, "lon": 75.7710, "rationale": "Fire & Rescue Route: coastal and commercial zone emergency access"},
    {"name": "Govt Model Boys HSS Mananchira", "district": "Kozhikode", "type": "school", "category": "education_child_safety", "lat": 11.2520, "lon": 75.7820, "rationale": "Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours"},
    {"name": "Farook College Kozhikode", "district": "Kozhikode", "type": "college", "category": "education_child_safety", "lat": 11.1890, "lon": 75.8500, "rationale": "Student Safety: high-density student transit corridor"},
    {"name": "ICDS Anganwadi Centre 18, Palayam / Mananchira", "district": "Kozhikode", "type": "anganwadi", "category": "education_child_safety", "lat": 11.2530, "lon": 75.7830, "rationale": "Childcare Safety Zone: heavy city center pedestrian and mother-child movement"},

    # ── 5. Malappuram ────────────────────────────────────────────────────────
    {"name": "Govt Medical College Hospital Manjeri", "district": "Malappuram", "type": "hospital", "category": "emergency", "lat": 11.1210, "lon": 76.1210, "rationale": "Tertiary Medical Care Route: heavy emergency ambulance movement"},
    {"name": "Taluk Head Quarters Hospital Malappuram", "district": "Malappuram", "type": "hospital", "category": "emergency", "lat": 11.0740, "lon": 76.0730, "rationale": "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"},
    {"name": "Family Health Centre Down Hill", "district": "Malappuram", "type": "clinic", "category": "emergency", "lat": 11.0680, "lon": 76.0770, "rationale": "Emergency & Healthcare Route: major town clinic access point"},
    {"name": "108 Emergency Ambulance Station, Down Hill Base", "district": "Malappuram", "type": "ambulance_station", "category": "emergency", "lat": 11.0690, "lon": 76.0750, "rationale": "Ambulance Emergency Dispatch Base: trauma response vehicle station"},
    {"name": "Malappuram Fire & Rescue Station, Civil Station", "district": "Malappuram", "type": "fire_station", "category": "emergency", "lat": 11.0760, "lon": 76.0780, "rationale": "Fire & Rescue Route: primary administrative district emergency line"},
    {"name": "MES College of Engineering Kuttippuram", "district": "Malappuram", "type": "college", "category": "education_child_safety", "lat": 10.8440, "lon": 76.0120, "rationale": "Engineering College: dense student motorcycle and bus movements"},
    {"name": "Govt Boys Higher Secondary School Malappuram", "district": "Malappuram", "type": "school", "category": "education_child_safety", "lat": 11.0720, "lon": 76.0710, "rationale": "Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours"},
    {"name": "Govt College Malappuram", "district": "Malappuram", "type": "college", "category": "education_child_safety", "lat": 11.0530, "lon": 76.0840, "rationale": "Student Safety: collegiate two-wheeler corridor"},
    {"name": "ICDS Anganwadi Centre 07, Civil Station Ward", "district": "Malappuram", "type": "anganwadi", "category": "education_child_safety", "lat": 11.0750, "lon": 76.0760, "rationale": "Childcare Safety Zone: creche and toddler safety perimeter"},

    # ── 6. Palakkad ──────────────────────────────────────────────────────────
    {"name": "District General Hospital Palakkad", "district": "Palakkad", "type": "hospital", "category": "emergency", "lat": 10.7780, "lon": 76.6520, "rationale": "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"},
    {"name": "Govt Medical College Hospital Palakkad", "district": "Palakkad", "type": "hospital", "category": "emergency", "lat": 10.8220, "lon": 76.6850, "rationale": "Apex Hospital Corridor: emergency trauma and patient transit"},
    {"name": "Indian Institute of Technology Palakkad (IIT Palakkad)", "district": "Palakkad", "type": "college", "category": "education_child_safety", "lat": 10.8030, "lon": 76.8150, "rationale": "National Institute Campus: regular student shuttle and cycling transit"},
    {"name": "NSS College of Engineering Palakkad", "district": "Palakkad", "type": "college", "category": "education_child_safety", "lat": 10.8240, "lon": 76.6420, "rationale": "Engineering College Corridor: heavy student two-wheeler traffic"},
    {"name": "Family Health Centre Pirayiri", "district": "Palakkad", "type": "clinic", "category": "emergency", "lat": 10.7810, "lon": 76.6280, "rationale": "Emergency & Healthcare Route: primary health centre corridor"},
    {"name": "108 Emergency Ambulance Station, District Hospital", "district": "Palakkad", "type": "ambulance_station", "category": "emergency", "lat": 10.7785, "lon": 76.6515, "rationale": "Ambulance Emergency Dispatch Base: continuous critical patient shuttles"},
    {"name": "Palakkad Fire & Rescue Station, Robinson Road", "district": "Palakkad", "type": "fire_station", "category": "emergency", "lat": 10.7730, "lon": 76.6530, "rationale": "Fire & Rescue Route: rapid emergency vehicle transit corridor"},
    {"name": "Govt Victoria Girls HSS Palakkad", "district": "Palakkad", "type": "school", "category": "education_child_safety", "lat": 10.7750, "lon": 76.6550, "rationale": "Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours"},
    {"name": "Govt Victoria College Palakkad", "district": "Palakkad", "type": "college", "category": "education_child_safety", "lat": 10.7890, "lon": 76.6480, "rationale": "Student Safety: dense student cycling and motorcycle traffic"},
    {"name": "ICDS Anganwadi Centre 21, Town South", "district": "Palakkad", "type": "anganwadi", "category": "education_child_safety", "lat": 10.7740, "lon": 76.6520, "rationale": "Childcare Safety Zone: vulnerable infants and parents at rush hour"},

    # ── 7. Thrissur ──────────────────────────────────────────────────────────
    {"name": "Govt Medical College Hospital Thrissur, Mulankunnathukavu", "district": "Thrissur", "type": "hospital", "category": "emergency", "lat": 10.6180, "lon": 76.2080, "rationale": "Apex Tertiary Care Center: central Kerala critical patient transit artery"},
    {"name": "Aswini Hospital Punkunnam", "district": "Thrissur", "type": "hospital", "category": "emergency", "lat": 10.5348, "lon": 76.2025, "rationale": "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"},
    {"name": "District General Hospital Thrissur", "district": "Thrissur", "type": "hospital", "category": "emergency", "lat": 10.5280, "lon": 76.2160, "rationale": "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"},
    {"name": "Govt Engineering College Thrissur (GECT)", "district": "Thrissur", "type": "college", "category": "education_child_safety", "lat": 10.5540, "lon": 76.2230, "rationale": "Engineering College: dense commuter, bike and student bus traffic"},
    {"name": "Family Health Centre Punkunnam", "district": "Thrissur", "type": "clinic", "category": "emergency", "lat": 10.5360, "lon": 76.1985, "rationale": "Emergency & Healthcare Route: neighborhood healthcare clinic road"},
    {"name": "108 Emergency Ambulance Station, Punkunnam / Aswini Base", "district": "Thrissur", "type": "ambulance_station", "category": "emergency", "lat": 10.5350, "lon": 76.2015, "rationale": "Ambulance Emergency Dispatch Base: rapid 108 ambulance response corridor"},
    {"name": "Thrissur Fire & Rescue Station, Round North / Shakthan", "district": "Thrissur", "type": "fire_station", "category": "emergency", "lat": 10.5180, "lon": 76.2140, "rationale": "Fire & Rescue Route: main urban emergency service deployment route"},
    {"name": "CMS Higher Secondary School Thrissur", "district": "Thrissur", "type": "school", "category": "education_child_safety", "lat": 10.5310, "lon": 76.2080, "rationale": "Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours"},
    {"name": "Sree Kerala Varma College Kanattukara", "district": "Thrissur", "type": "college", "category": "education_child_safety", "lat": 10.5290, "lon": 76.1960, "rationale": "Student Safety: very dense college student bike and foot traffic"},
    {"name": "ICDS Anganwadi Centre No. 12, Punkunnam", "district": "Thrissur", "type": "anganwadi", "category": "education_child_safety", "lat": 10.5352, "lon": 76.1995, "rationale": "Childcare Safety Zone: young children, strollers, and mothers crossing"},

    # ── 8. Ernakulam (Urban Core + Eastern Suburbs: Puthencruz, Kakkanad, Kolenchery) ──
    {"name": "Muthoot Institute of Technology & Science (MITS)", "district": "Ernakulam", "type": "college", "category": "education_child_safety", "lat": 9.9638, "lon": 76.4116, "rationale": "Engineering College Campus: heavy pedestrian, bus, and student traffic on access roads"},
    {"name": "Community Health Centre Puthencruz", "district": "Ernakulam", "type": "clinic", "category": "emergency", "lat": 9.9620, "lon": 76.4190, "rationale": "Emergency & Primary Healthcare: local patient transport corridor"},
    {"name": "Govt Higher Secondary School Puthencruz", "district": "Ernakulam", "type": "school", "category": "education_child_safety", "lat": 9.9660, "lon": 76.4150, "rationale": "Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours"},
    {"name": "MOSC Medical College Hospital Kolenchery", "district": "Ernakulam", "type": "hospital", "category": "emergency", "lat": 9.9760, "lon": 76.4810, "rationale": "Apex Trauma Care & Emergency Corridor: major casualty ambulance route"},
    {"name": "Rajagiri School of Engineering & Technology (RSET)", "district": "Ernakulam", "type": "college", "category": "education_child_safety", "lat": 10.0105, "lon": 76.3570, "rationale": "Student Safety: collegiate arterial access route and IT corridor"},
    {"name": "Cochin University of Science and Technology (CUSAT)", "district": "Ernakulam", "type": "college", "category": "education_child_safety", "lat": 10.0430, "lon": 76.3260, "rationale": "University Campus: high density student, bus and two-wheeler movement"},
    {"name": "Amrita Institute of Medical Sciences (AIMS), Edapally", "district": "Ernakulam", "type": "hospital", "category": "emergency", "lat": 10.0330, "lon": 76.2920, "rationale": "Apex Quaternary Care Hospital: non-stop ambulance and patient transport"},
    {"name": "Aster Medcity, Cheranalloor", "district": "Ernakulam", "type": "hospital", "category": "emergency", "lat": 10.0490, "lon": 76.2650, "rationale": "Apex Emergency Trauma Center: water & road ambulance corridor"},
    {"name": "VPS Lakeshore Hospital, Nettoor", "district": "Ernakulam", "type": "hospital", "category": "emergency", "lat": 9.9240, "lon": 76.3190, "rationale": "NH 66 Trauma Base: high casualty intake corridor"},
    {"name": "Medical Trust Hospital, MG Road", "district": "Ernakulam", "type": "hospital", "category": "emergency", "lat": 9.9650, "lon": 76.2890, "rationale": "Central Urban Trauma Center: busy ambulance route"},
    {"name": "General Hospital Ernakulam", "district": "Ernakulam", "type": "hospital", "category": "emergency", "lat": 9.9750, "lon": 76.2810, "rationale": "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"},
    {"name": "Taluk Hospital Tripunithura", "district": "Ernakulam", "type": "hospital", "category": "emergency", "lat": 9.9510, "lon": 76.3450, "rationale": "Suburban Emergency Care: heavy outpatient and referral route"},
    {"name": "Taluk Hospital Aluva", "district": "Ernakulam", "type": "hospital", "category": "emergency", "lat": 10.1110, "lon": 76.3520, "rationale": "Northern Suburb Emergency Care: Aluva bypass junction access"},
    {"name": "Urban Family Health Centre Panampilly Nagar", "district": "Ernakulam", "type": "clinic", "category": "emergency", "lat": 9.9630, "lon": 76.2970, "rationale": "Emergency & Healthcare Route: primary family health facility route"},
    {"name": "108 Emergency Ambulance Hub, Marine Drive / General Hospital", "district": "Ernakulam", "type": "ambulance_station", "category": "emergency", "lat": 9.9755, "lon": 76.2805, "rationale": "Ambulance Emergency Dispatch Base: continuous emergency transit route"},
    {"name": "Fire & Rescue Station Thrikkakara / Kakkanad", "district": "Ernakulam", "type": "fire_station", "category": "emergency", "lat": 10.0210, "lon": 76.3420, "rationale": "Infopark & Civil Station Fire Tender Corridor"},
    {"name": "Club Road Fire & Rescue Station Ernakulam", "district": "Ernakulam", "type": "fire_station", "category": "emergency", "lat": 9.9740, "lon": 76.2870, "rationale": "Fire & Rescue Route: dense city center fire tender corridor"},
    {"name": "St. Albert's Higher Secondary School Ernakulam", "district": "Ernakulam", "type": "school", "category": "education_child_safety", "lat": 9.9820, "lon": 76.2790, "rationale": "Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours"},
    {"name": "Bhavan's Adarsha Vidyalaya Kakkanad", "district": "Ernakulam", "type": "school", "category": "education_child_safety", "lat": 10.0150, "lon": 76.3510, "rationale": "Major Suburban School: heavy school bus and carpool congestion"},
    {"name": "Maharaja's College Ernakulam", "district": "Ernakulam", "type": "college", "category": "education_child_safety", "lat": 9.9720, "lon": 76.2840, "rationale": "Student Safety: central college student corridor with heavy traffic"},
    {"name": "ICDS Anganwadi Centre 42, Panampilly Nagar", "district": "Ernakulam", "type": "anganwadi", "category": "education_child_safety", "lat": 9.9640, "lon": 76.2990, "rationale": "Childcare Safety Zone: neighborhood toddlers and maternal care road"},
    {"name": "ICDS Anganwadi Centre, Varikoli / Puthencruz", "district": "Ernakulam", "type": "anganwadi", "category": "education_child_safety", "lat": 9.9645, "lon": 76.4135, "rationale": "Childcare Safety Zone: local toddler and creche corridor"},

    # ── 9. Idukki ────────────────────────────────────────────────────────────
    {"name": "District Hospital Thodupuzha", "district": "Idukki", "type": "hospital", "category": "emergency", "lat": 9.8960, "lon": 76.7190, "rationale": "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"},
    {"name": "Govt Medical College Hospital Idukki, Painavu", "district": "Idukki", "type": "hospital", "category": "emergency", "lat": 9.8490, "lon": 76.9210, "rationale": "Highland Tertiary Care Center: mountain emergency transport"},
    {"name": "Primary Health Centre Karimannoor", "district": "Idukki", "type": "clinic", "category": "emergency", "lat": 9.9230, "lon": 76.7690, "rationale": "Emergency & Healthcare Route: rural hill population medical access"},
    {"name": "108 Mountain Rescue Ambulance Base, Thodupuzha", "district": "Idukki", "type": "ambulance_station", "category": "emergency", "lat": 9.8955, "lon": 76.7185, "rationale": "Ambulance Emergency Dispatch Base: hill rescue unit corridor"},
    {"name": "Thodupuzha Fire & Rescue Station, Mangattukavala", "district": "Idukki", "type": "fire_station", "category": "emergency", "lat": 9.8920, "lon": 76.7260, "rationale": "Fire & Rescue Route: highland disaster and fire rescue deployment"},
    {"name": "St. Sebastian Higher Secondary School Thodupuzha", "district": "Idukki", "type": "school", "category": "education_child_safety", "lat": 9.8940, "lon": 76.7160, "rationale": "Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours"},
    {"name": "Newman College Thodupuzha", "district": "Idukki", "type": "college", "category": "education_child_safety", "lat": 9.9010, "lon": 76.7150, "rationale": "Student Safety: collegiate arterial access route"},
    {"name": "ICDS Anganwadi Centre 05, Mangattukavala", "district": "Idukki", "type": "anganwadi", "category": "education_child_safety", "lat": 9.8925, "lon": 76.7250, "rationale": "Childcare Safety Zone: nursery and creche access road"},

    # ── 10. Kottayam ─────────────────────────────────────────────────────────
    {"name": "Govt Medical College Hospital Kottayam, Gandhinagar", "district": "Kottayam", "type": "hospital", "category": "emergency", "lat": 9.6380, "lon": 76.5290, "rationale": "Apex Tertiary Care Hospital: South-Central Kerala trauma and ambulance hub"},
    {"name": "District General Hospital Kottayam", "district": "Kottayam", "type": "hospital", "category": "emergency", "lat": 9.5930, "lon": 76.5230, "rationale": "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"},
    {"name": "Urban Family Health Centre Thirunakkara", "district": "Kottayam", "type": "clinic", "category": "emergency", "lat": 9.5900, "lon": 76.5210, "rationale": "Emergency & Healthcare Route: central clinic outpatient passage"},
    {"name": "108 Emergency Ambulance Hub, Baker Junction", "district": "Kottayam", "type": "ambulance_station", "category": "emergency", "lat": 9.5925, "lon": 76.5240, "rationale": "Ambulance Emergency Dispatch Base: rapid town-center dispatch base"},
    {"name": "Kottayam Fire & Rescue Station, Shastri Road", "district": "Kottayam", "type": "fire_station", "category": "emergency", "lat": 9.5910, "lon": 76.5260, "rationale": "Fire & Rescue Route: commercial hub fast emergency egress"},
    {"name": "CMS College Higher Secondary School Kottayam", "district": "Kottayam", "type": "school", "category": "education_child_safety", "lat": 9.5980, "lon": 76.5250, "rationale": "Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours"},
    {"name": "CMS College Kottayam", "district": "Kottayam", "type": "college", "category": "education_child_safety", "lat": 9.5990, "lon": 76.5260, "rationale": "Student Safety: high volume college pedestrian zone"},
    {"name": "Rajiv Gandhi Institute of Technology (RIT Kottayam)", "district": "Kottayam", "type": "college", "category": "education_child_safety", "lat": 9.5740, "lon": 76.6210, "rationale": "Engineering College Campus: heavy student transit corridor"},
    {"name": "ICDS Anganwadi Centre 14, Thirunakkara", "district": "Kottayam", "type": "anganwadi", "category": "education_child_safety", "lat": 9.5915, "lon": 76.5225, "rationale": "Childcare Safety Zone: nursery school road corridor"},

    # ── 11. Alappuzha ────────────────────────────────────────────────────────
    {"name": "Govt Medical College Hospital Alappuzha, Vandanam", "district": "Alappuzha", "type": "hospital", "category": "emergency", "lat": 9.4210, "lon": 76.3420, "rationale": "Coastal Highway Tertiary Hospital: critical accident victim route"},
    {"name": "General Hospital Alappuzha", "district": "Alappuzha", "type": "hospital", "category": "emergency", "lat": 9.4970, "lon": 76.3310, "rationale": "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"},
    {"name": "Urban Family Health Centre Mullakkal", "district": "Alappuzha", "type": "clinic", "category": "emergency", "lat": 9.4890, "lon": 76.3340, "rationale": "Emergency & Healthcare Route: bustling municipal clinic access"},
    {"name": "108 Emergency Ambulance Station, General Hospital", "district": "Alappuzha", "type": "ambulance_station", "category": "emergency", "lat": 9.4975, "lon": 76.3305, "rationale": "Ambulance Emergency Dispatch Base: continuous trauma dispatch artery"},
    {"name": "Alappuzha Fire & Rescue Station, Beach Road", "district": "Alappuzha", "type": "fire_station", "category": "emergency", "lat": 9.4920, "lon": 76.3240, "rationale": "Fire & Rescue Route: coastal hazard and commercial fire route"},
    {"name": "Govt Model Boys HSS Alappuzha", "district": "Alappuzha", "type": "school", "category": "education_child_safety", "lat": 9.4950, "lon": 76.3360, "rationale": "Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours"},
    {"name": "Sanatana Dharma College (SD College) Alappuzha", "district": "Alappuzha", "type": "college", "category": "education_child_safety", "lat": 9.4670, "lon": 76.3450, "rationale": "Student Safety: collegiate cycle and motorcycle arterial corridor"},
    {"name": "ICDS Anganwadi Centre 08, Mullakkal", "district": "Alappuzha", "type": "anganwadi", "category": "education_child_safety", "lat": 9.4905, "lon": 76.3330, "rationale": "Childcare Safety Zone: creche drop-off safety area"},

    # ── 12. Pathanamthitta ───────────────────────────────────────────────────
    {"name": "Govt Medical College Hospital Konni", "district": "Pathanamthitta", "type": "hospital", "category": "emergency", "lat": 9.2310, "lon": 76.8450, "rationale": "Highland Medical College corridor: emergency medical transit"},
    {"name": "General Hospital Pathanamthitta", "district": "Pathanamthitta", "type": "hospital", "category": "emergency", "lat": 9.2680, "lon": 76.7870, "rationale": "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"},
    {"name": "Family Health Centre Kumbazha", "district": "Pathanamthitta", "type": "clinic", "category": "emergency", "lat": 9.2620, "lon": 76.8040, "rationale": "Emergency & Healthcare Route: primary outpatient corridor"},
    {"name": "108 Emergency Ambulance Station, Town Base", "district": "Pathanamthitta", "type": "ambulance_station", "category": "emergency", "lat": 9.2675, "lon": 76.7865, "rationale": "Ambulance Emergency Dispatch Base: pilgrim and town emergency dispatch"},
    {"name": "Pathanamthitta Fire & Rescue Station, Ring Road", "district": "Pathanamthitta", "type": "fire_station", "category": "emergency", "lat": 9.2650, "lon": 76.7890, "rationale": "Fire & Rescue Route: essential mountain and forest fire response route"},
    {"name": "Govt Higher Secondary School Pathanamthitta", "district": "Pathanamthitta", "type": "school", "category": "education_child_safety", "lat": 9.2690, "lon": 76.7840, "rationale": "Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours"},
    {"name": "Catholicate College Pathanamthitta", "district": "Pathanamthitta", "type": "college", "category": "education_child_safety", "lat": 9.2730, "lon": 76.7820, "rationale": "Student Safety: heavy student bus and pedestrian flow"},
    {"name": "ICDS Anganwadi Centre 11, Ring Road Ward", "district": "Pathanamthitta", "type": "anganwadi", "category": "education_child_safety", "lat": 9.2660, "lon": 76.7880, "rationale": "Childcare Safety Zone: young toddlers safety buffer"},

    # ── 13. Kollam ───────────────────────────────────────────────────────────
    {"name": "Govt Medical College Hospital Kollam, Parippally", "district": "Kollam", "type": "hospital", "category": "emergency", "lat": 8.8120, "lon": 76.7580, "rationale": "NH 66 Apex Tertiary Hospital: major trauma and ambulance hub"},
    {"name": "District Hospital Kollam", "district": "Kollam", "type": "hospital", "category": "emergency", "lat": 8.8890, "lon": 76.5920, "rationale": "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"},
    {"name": "TKM College of Engineering Kollam", "district": "Kollam", "type": "college", "category": "education_child_safety", "lat": 8.9130, "lon": 76.6340, "rationale": "Engineering College Campus: heavy pedestrian, two-wheeler and bus flow"},
    {"name": "Urban Family Health Centre Kadappakada", "district": "Kollam", "type": "clinic", "category": "emergency", "lat": 8.8950, "lon": 76.6040, "rationale": "Emergency & Healthcare Route: bustling urban outpatient route"},
    {"name": "108 Emergency Ambulance Station, Chinnakada Base", "district": "Kollam", "type": "ambulance_station", "category": "emergency", "lat": 8.8880, "lon": 76.5905, "rationale": "Ambulance Emergency Dispatch Base: primary coastal emergency dispatch"},
    {"name": "Kollam Fire & Rescue Station, Chamakkada", "district": "Kollam", "type": "fire_station", "category": "emergency", "lat": 8.8860, "lon": 76.5870, "rationale": "Fire & Rescue Route: commercial port and city fire engine route"},
    {"name": "Govt Model Boys HSS Thevally", "district": "Kollam", "type": "school", "category": "education_child_safety", "lat": 8.8970, "lon": 76.5820, "rationale": "Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours"},
    {"name": "Fatima Mata National College Kollam", "district": "Kollam", "type": "college", "category": "education_child_safety", "lat": 8.8840, "lon": 76.5960, "rationale": "Student Safety: collegiate arterial access route"},
    {"name": "ICDS Anganwadi Centre 04, Kadappakada Ward", "district": "Kollam", "type": "anganwadi", "category": "education_child_safety", "lat": 8.8945, "lon": 76.6030, "rationale": "Childcare Safety Zone: toddlers and young parents road sector"},

    # ── 14. Thiruvananthapuram ───────────────────────────────────────────────
    {"name": "Govt Medical College Hospital Thiruvananthapuram (MCH)", "district": "Thiruvananthapuram", "type": "hospital", "category": "emergency", "lat": 8.5230, "lon": 76.9270, "rationale": "Apex Level-1 Trauma Hospital: south India's largest patient casualty influx"},
    {"name": "Sree Chitra Tirunal Institute (SCTIMST)", "district": "Thiruvananthapuram", "type": "hospital", "category": "emergency", "lat": 8.5210, "lon": 76.9280, "rationale": "National Cardiac & Neuro Center: critical emergency life-support transit"},
    {"name": "General Hospital Thiruvananthapuram", "district": "Thiruvananthapuram", "type": "hospital", "category": "emergency", "lat": 8.4980, "lon": 76.9420, "rationale": "Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes"},
    {"name": "College of Engineering Trivandrum (CET)", "district": "Thiruvananthapuram", "type": "college", "category": "education_child_safety", "lat": 8.5460, "lon": 76.9060, "rationale": "Engineering University: high density student bike, car and bus traffic"},
    {"name": "Govt Engineering College Barton Hill", "district": "Thiruvananthapuram", "type": "college", "category": "education_child_safety", "lat": 8.5080, "lon": 76.9420, "rationale": "Engineering College: narrow urban access roads with dense student movement"},
    {"name": "Urban Primary Health Centre Pattom", "district": "Thiruvananthapuram", "type": "clinic", "category": "emergency", "lat": 8.5250, "lon": 76.9440, "rationale": "Emergency & Healthcare Route: central clinic access"},
    {"name": "108 Central Emergency Ambulance Control Hub, MCH Base", "district": "Thiruvananthapuram", "type": "ambulance_station", "category": "emergency", "lat": 8.5235, "lon": 76.9265, "rationale": "State 108 Emergency Ambulance Headquarters & rapid dispatch base"},
    {"name": "Fire & Rescue Station Chengalchoola (Headquarters)", "district": "Thiruvananthapuram", "type": "fire_station", "category": "emergency", "lat": 8.4920, "lon": 76.9530, "rationale": "Kerala State Fire Headquarters: primary rapid response station"},
    {"name": "Govt Model Boys HSS Thycaud", "district": "Thiruvananthapuram", "type": "school", "category": "education_child_safety", "lat": 8.4910, "lon": 76.9580, "rationale": "Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours"},
    {"name": "University College Thiruvananthapuram", "district": "Thiruvananthapuram", "type": "college", "category": "education_child_safety", "lat": 8.5020, "lon": 76.9510, "rationale": "State University Campus: dense student walking and transit route"},
    {"name": "ICDS Anganwadi Centre 16, Pattom Palace Ward", "district": "Thiruvananthapuram", "type": "anganwadi", "category": "education_child_safety", "lat": 8.5240, "lon": 76.9450, "rationale": "Childcare Safety Zone: nursery and infant health centre corridor"},
]

AREAS = {
    "ernakulam": {"name": "Ernakulam / Kochi Metro", "district": "Ernakulam", "bbox": (9.90, 76.24, 10.10, 76.45)},
    "thrissur": {"name": "Thrissur Urban Core", "district": "Thrissur", "bbox": (10.48, 76.16, 10.58, 76.26)},
    "thiruvananthapuram": {"name": "Trivandrum Capital Corridor", "district": "Thiruvananthapuram", "bbox": (8.46, 76.90, 8.56, 77.00)},
    "kozhikode": {"name": "Kozhikode Metro Core", "district": "Kozhikode", "bbox": (11.21, 75.73, 11.31, 75.87)},
}

OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]


def fetch_osm_pois(bbox, district="Ernakulam"):
    """Query Overpass API for real-world school, hospital, and emergency POIs."""
    s, w, n, e = bbox
    query = (
        f"[out:json][timeout:35];\n"
        f"(\n"
        f'  node["amenity"~"hospital|clinic|school|college|kindergarten|fire_station"]({s},{w},{n},{e});\n'
        f'  way["amenity"~"hospital|clinic|school|college|kindergarten|fire_station"]({s},{w},{n},{e});\n'
        f");\n"
        f"out center tags;\n"
    )
    headers = {"User-Agent": "NagarNivaranGIS/1.0"}
    for endpoint in OVERPASS_ENDPOINTS:
        try:
            resp = requests.post(endpoint, data={"data": query}, headers=headers, timeout=40)
            if resp.status_code == 200:
                elements = resp.json().get("elements", [])
                results = []
                for el in elements:
                    tags = el.get("tags", {})
                    name = tags.get("name:en") or tags.get("name")
                    amenity = tags.get("amenity", "facility")
                    if not name:
                        continue
                    if el.get("type") == "node":
                        lat, lon = el.get("lat"), el.get("lon")
                    else:
                        c = el.get("center", {})
                        lat, lon = c.get("lat"), c.get("lon")
                    if lat is None or lon is None:
                        continue

                    is_emerg = amenity in ("hospital", "clinic", "fire_station")
                    results.append({
                        "name": str(name)[:180],
                        "district": district,
                        "type": amenity if amenity != "kindergarten" else "anganwadi",
                        "category": "emergency" if is_emerg else "education_child_safety",
                        "lat": float(lat),
                        "lon": float(lon),
                        "rationale": "High Risk Facility: road safety priority zone" if not is_emerg else "Emergency & Lifesaving Route: rapid response access corridor",
                        "osm_id": f"osm_{el.get('type')}_{el.get('id')}",
                    })
                return results
        except Exception:
            continue
    return []


def export_pois_to_files(pois_list):
    """Write POIs to data/kerala_pois.json and data/kerala_pois.geojson."""
    os.makedirs(DATA_DIR, exist_ok=True)

    # 1. Clean JSON list
    with open(POIS_JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(pois_list, f, indent=2, ensure_ascii=False)
    print(f"[Export] Saved {len(pois_list)} POIs to {POIS_JSON_PATH}")

    # 2. GeoJSON FeatureCollection
    features = []
    for p in pois_list:
        features.append({
            "type": "Feature",
            "geometry": {
                "type": "Point",
                "coordinates": [round(p["lon"], 6), round(p["lat"], 6)]
            },
            "properties": {
                "name": p["name"],
                "district": p.get("district", ""),
                "type": p["type"],
                "category": p.get("category", "emergency"),
                "rationale": p.get("rationale", ""),
                "osm_id": p.get("osm_id", ""),
            }
        })
    geojson_doc = {
        "type": "FeatureCollection",
        "features": features,
    }
    with open(POIS_GEOJSON_PATH, "w", encoding="utf-8") as f:
        json.dump(geojson_doc, f, indent=2, ensure_ascii=False)
    print(f"[Export] Saved GeoJSON FeatureCollection to {POIS_GEOJSON_PATH}")


def load_into_postgis(pois_list):
    """Attempt to load POIs into PostGIS if database is available."""
    try:
        import geopandas as gpd
        from sqlalchemy import create_engine, text

        engine = create_engine(DB_URL, connect_args={"connect_timeout": 2})
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))

        print(f"\n[PostGIS] Database connection active at {DB_URL}. Loading table `pois`...")
        rows = []
        for p in pois_list:
            geom = Point(float(p["lon"]), float(p["lat"]))
            rows.append({
                "osm_id": p.get("osm_id") or f"poi_{round(p['lat'], 4)}_{round(p['lon'], 4)}",
                "name": p["name"][:250],
                "amenity": p["type"][:60],
                "emergency": "ambulance_station" if p["type"] == "ambulance_station" else None,
                "category": p.get("category", "emergency"),
                "rationale": p.get("rationale", ""),
                "district": p.get("district"),
                "geometry": geom,
            })
        gdf = gpd.GeoDataFrame(rows, crs="EPSG:4326")
        gdf.to_postgis("pois", engine, if_exists="replace", index=False)

        with engine.begin() as conn:
            conn.execute(text("CREATE INDEX IF NOT EXISTS idx_pois_geom ON pois USING GIST (geometry);"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS idx_pois_amenity ON pois (amenity);"))
        print("[PostGIS] Successfully loaded POIs with spatial GiST index!")
    except Exception as e:
        print(f"[PostGIS Notice] PostgreSQL is not online or unreachable ({type(e).__name__}).")
        print("                 The system will smoothly use `data/kerala_pois.json` for high-risk POI spatial matching.")


def main():
    parser = argparse.ArgumentParser(description="Build and load Kerala POI dataset for Nagar Nivaran GIS.")
    parser.add_argument("--skip-osm", action="store_true", default=False, help="Skip Overpass OSM API query and use curated dataset")
    parser.add_argument("--districts", type=str, help="Comma-separated district names to fetch from OSM (e.g. ernakulam,thrissur)")
    args = parser.parse_args()

    print("================================================================")
    print("Nagar Nivaran GIS - Comprehensive Kerala POI Builder & Loader")
    print("================================================================")

    all_pois = list(CURATED_KERALA_POIS)
    print(f"Loaded {len(all_pois)} curated Kerala POIs across all 14 districts.")

    # Optionally augment with live OSM
    if not args.skip_osm:
        target_keys = ["ernakulam", "thrissur"]
        if args.districts:
            target_keys = [d.strip().lower() for d in args.districts.split(",") if d.strip().lower() in AREAS]

        for k in target_keys:
            info = AREAS.get(k)
            if not info:
                continue
            print(f"Fetching live OSM POIs for {info['name']}...")
            osm_pois = fetch_osm_pois(info["bbox"], district=info["district"])
            print(f"  Got {len(osm_pois)} POIs from OSM for {info['district']}")
            all_pois.extend(osm_pois)

    # Deduplicate POIs by (round(lat, 4), round(lon, 4), name)
    seen = set()
    deduped = []
    for p in all_pois:
        key = (round(p["lat"], 4), round(p["lon"], 4), p["name"].strip().lower())
        if key not in seen:
            seen.add(key)
            deduped.append(p)

    print(f"\nTotal unique POIs in dataset: {len(deduped)}")

    # 1. Export to data/kerala_pois.json
    export_pois_to_files(deduped)

    # 2. Attempt PostGIS load
    load_into_postgis(deduped)

    print("\n[Done] Kerala POI dataset ready!")


if __name__ == "__main__":
    main()
