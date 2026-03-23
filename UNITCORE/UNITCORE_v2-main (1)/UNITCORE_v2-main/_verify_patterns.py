import re

# Budget patterns (same as in dashboard.html ctTriple sumMatch)
patterns = [
    (r'^(?!.*interpret)(?!.*combined).*(?:ct\s*scan[,;]?\s*chest|tomograph.*(?:thorax|thorac|chest))', 'CT Chest'),
    (r'interpretation.*(?:chest\s*ct\s*scan|tomograph.*(?:thorax|thorac|chest))', 'Interpretation Chest'),
    (r'^(?!.*interpret)(?!.*combined).*(?:ct\s*scan[,;]?\s*abdomen|tomograph.*abdomen)', 'CT Abdomen'),
    (r'interpretation.*(?:abdomen\s*ct\s*scan|tomograph.*abdomen)', 'Interpretation Abdomen'),
    (r'^(?!.*interpret)(?!.*combined).*(?:ct\s*scan[,;]?\s*pelvis|tomograph.*pelvi)', 'CT Pelvis'),
    (r'interpretation.*(?:pelvis?\s*ct\s*scan|tomograph.*pelvi)', 'Interpretation Pelvis'),
    (r'recist', 'RECIST'),
    (r'image\s*transfer.*(?:ct|mri).*3\s*exam', 'Image Transfer 3 exams'),
]

# MK5684-004 items
mk5684 = [
    "CT Scan, Chest with contrast (up to 18 per patient)",
    "Interpretation and Report of Chest CT Scan (up to 18 per patient)",
    "CT Scan, abdomen with contrast (up to 18 per patient)",
    "Interpretation and Report of Abdomen CT scan (up to 18 per patient)",
    "CT Scan, Pelvis with contrast (up to 18 per patient)",
    "Interpretation and Report of Pelvis CT scan (up to 18 per patient)",
    "RECIST (up to 18 per patient)",
    "Image Transfer: CT or MRI  - 3 exams per timepoint",
    # Should NOT match:
    "Combined CT Scan, chest, pelvis and abdomen with contrast (up to 5 per patient)",
    "Interpretation and Report of Chest, Abdomen, Pelvis Combined CT scan (up to 5 per patient)",
]

# MK3475-587 items
mk587 = [
    "Computerized axial tomography, thorax, thoracic, chest (Cat Scan) (CT Scan); with contrast material(s) (up to 40 per patient)",
    "Interpretation and Report; Computerized axial tomography, thorax, thoracic, chest (Cat Scan) (CT Scan); with contrast material(s) (up to 40 per patient)",
    "Computerized axial tomography, abdomen, abdominal (Cat Scan) (CT Scan); with contrast material(s) (up to 40 per patient)",
    "Interpretation and Report; Computerized axial tomography, abdomen, abdominal (Cat Scan) (CT Scan); with contrast material(s) (up to 40 per patient)",
    "Computerized axial tomography, pelvis, pelvic (Cat Scan) (CT Scan); with contrast material(s) (up to 40 per patient)",
    "Interpretation and Report; Computerized axial tomography, pelvis, pelvic (Cat Scan) (CT Scan); with contrast material(s) (up to 40 per patient)",
    "Response Evaluation Criteria in Solid Tumors (RECIST), RECIST Tumor Response Criteria; clinician-rated (up to 40 per patient)",
    "Image Transfer CT o MRI 3 exam",
    # Should NOT match:
    "Image Transfer CT o MRI 1 exam",
    "Image Transfer CT o MRI 2 exam",
]

for study, items in [("MK5684-004", mk5684), ("MK3475-587", mk587)]:
    print(f"\n=== {study} ===")
    for item in items:
        matches = []
        for pat, name in patterns:
            if re.search(pat, item, re.I):
                matches.append(name)
        status = ", ".join(matches) if matches else "NO MATCH"
        print(f"  {status:30s} <- {item[:80]}")
