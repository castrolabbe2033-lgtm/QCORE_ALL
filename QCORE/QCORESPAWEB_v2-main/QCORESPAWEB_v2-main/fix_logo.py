from PIL import Image
import numpy as np
from scipy import ndimage
import shutil

src = r'C:\Users\jorge.castros\Downloads\RESPALDO_IMPERIO_PIPINHO\SMARTSTUDENT\SMARTSTUDENT_PAGE-main\franco_v8-main\img\logo.png'
dst = r'c:\Users\jorge.castros\Downloads\QCORESPAWEB_v1-main\QCORESPAWEB_v1-main\PAGINA_QCORE\assets\smartstudent-logo.png'

# Restore original logo from source
shutil.copy2(src, dst)
print('Restored original logo')

# Remove only the OUTER white background using connected-component flood fill
img = Image.open(dst).convert('RGBA')
data = np.array(img)

# Create a mask of near-white pixels (R,G,B all > 240)
r, g, b = data[:,:,0], data[:,:,1], data[:,:,2]
white_mask = (r > 240) & (g > 240) & (b > 240)

# Label connected components of white pixels
labeled, num_features = ndimage.label(white_mask)
print(f'Found {num_features} connected white regions')

# Find which labels touch the image border (those are the background)
border_labels = set()
border_labels.update(labeled[0, :].tolist())      # top row
border_labels.update(labeled[-1, :].tolist())     # bottom row
border_labels.update(labeled[:, 0].tolist())      # left col
border_labels.update(labeled[:, -1].tolist())     # right col
border_labels.discard(0)  # 0 means not white

print(f'Border-connected white regions (labels): {border_labels}')

# Make only the border-connected white pixels transparent
for label in border_labels:
    mask = labeled == label
    count = np.sum(mask)
    print(f'  Region {label}: {count} pixels -> transparent')
    data[mask, 3] = 0

result = Image.fromarray(data)
result.save(dst)
print('Saved updated logo')

# Verify
img2 = Image.open(dst)
d2 = np.array(img2)
opaque = np.sum(d2[:,:,3] > 0)
total = d2.shape[0] * d2.shape[1]
print(f'Opaque: {opaque} ({opaque/total*100:.1f}%)')
print(f'Transparent: {total-opaque} ({(total-opaque)/total*100:.1f}%)')
print(f'Center pixel (512,512): {img2.getpixel((512,512))}')
print(f'Corner pixel (0,0): {img2.getpixel((0,0))}')
