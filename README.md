# Graphics-BLINK: Interactive 3D Model Viewer

- **Author:** Thu Le
- **Course:** Computer Graphics I
- **Source code:** [github.com/lethu07/Graphics-BLINK](https://github.com/lethu07/Graphics-BLINK)  
- **Live application:** [lethu07.github.io/Graphics-BLINK/](https://lethu07.github.io/Graphics-BLINK/)  
- **Demo video:** [youtu.be/j9omi48HoTU](https://youtu.be/j9omi48HoTU)

## Design plan

The design is an interactive “light and texture show”, inspired by Cincinnati BLINK. 
The level selector lets viewers move from a simple textured model to lighting
controls, fragment recoloring, and finally a click-triggered cyan shockwave.

The level 4 shockwave takes inspiration from these visual references:

- [Shockwave reference 1](https://www.youtube.com/shorts/R-bKYRFRkzc)
- [Shockwave reference 2](https://www.youtube.com/watch?v=7GXPUUvH6A4)

These are references for the expanding energy-wave idea; the effect in this
project is implemented as an original WebGL shader effect.

## Features and controls

| Control | Action |
| --- | --- |
| **Model** | Switch between Spot the cow and the Utah teapot. |
| **Level** | Select one of the visual modes described below. |
| **Left-drag** | Orbit around the model. |
| **Right-drag** or **Shift-drag** | Pan the camera. |
| **Mouse wheel** | Zoom in or out. |
| **R** or **Reset view** | Restore the starting camera view. |
| **Canvas click (Level 4)** | Launch an expanding neon-cyan shockwave from the clicked screen position. |

### Visual levels

- **Level 0 - Textured model:** Draws the model without lighting. The teapot
  uses the brick texture.
  ![cow0](demo/cow0.jpeg)
  ![pot0](demo/pot0.jpeg)
- **Level 1 - Phong lighting:** Combines the model texture with ambient,
  directional, and point-light shading. The teapot
  uses the fabric texture.
  ![cow1](demo/cow1.jpeg)
  ![pot1](demo/pot1.jpeg)
- **Level 2 - Lighting controls:** User can adjust the point-light position,
  directional-light vector, and material shininess.
  ![cow2](demo/cow2.jpeg)
  ![pot2](demo/pot2.jpeg)
- **Level 3 - Fragment recoloring:** User can replaces near-white parts of the model
  with a different color.
  ![cow3](demo/cow3.jpeg)
  ![pot3](demo/pot3.jpeg)
- **Level 4 - Click shockwave:** Clicking the canvas triggers a bright,
  expanding cyan ring that fades as it moves outward. The model still keeps its
  standard lighting beneath.   
  https://github.com/user-attachments/assets/943b1edf-9081-492a-8b3b-a2877b9e4761   
  https://github.com/user-attachments/assets/6a59df4c-e846-40a6-af26-1772284d77de   

## Implementation

### 1. Geometry & Viewing Pipeline (Level 0)
* **Mesh & Texture Loading**: Models are parsed into vertex positions, texture coordinates ($uv$), and surface normals. Image textures are loaded asynchronously and sampled using `gl.LINEAR`).
* **Pinhole Camera & Transformations**: Vertices pass through the standard coordinate pipeline:
  $$\text{Model Space} \rightarrow \text{World Space} \rightarrow \text{View Space} \rightarrow \text{Clip Space}$$
  The perspective matrix simulates a **pinhole camera** (making distant objects appear smaller), while an interactive **Orbit Camera** lets users orbit, pan, and zoom around the model in real time.


### 2. Phong Lighting & Shading (Level 1)
* **Normal Matrix**: Surface normals are transformed using the model matrix's rotational component to ensure lighting stays accurate under rotation and scaling.
* **Phong Illumination Model**:
  - **Ambient**: Baseline light ensuring shadowed faces don't turn completely black.
  - **Directional Diffuse**: Lambertian reflection based on the light angle relative to the surface normal ($\mathbf{N} \cdot \mathbf{L}$), scaled by texture colors.
  - **Specular Highlights**: Untinted glossy reflections based on view angle and reflection direction ($\mathbf{R} \cdot \mathbf{V}$).
  - **Point Light Attenuation**: Local point light brightness smoothly falls off over distance.


### 3. Dynamic Lighting Controls (Level 2)
Sliders send  values to GPU uniforms without recompiling shaders:
* **Light Vectors**: Interactively reposition directional light vectors and point light 3D coordinates.
* **Shininess Exponent ($\alpha$)**: Controls highlight sharpness.


### 4. White Fragments Recoloring (Level 3)
Swapping to a dedicated fragment shader (`level3-white.frag`):
* **Bright Thresholding**: Calculates average pixel brightness to isolate bright regions (such as patterns on the teapot or white patches on the cow).
* **Targeted Recoloring**: Blends these bright fragments with a user-selected color from an HTML color picker while leaving darker regions untouched.


### 5. Interactive Click Shockwave (Level 4)
* **Screen-Space Alignment**: Canvas click locations are converted into normalized screen space ($[-1, 1]$) to ensure the wave origin matches where the user clicked regardless of camera angle.
* **Procedural wave**: The fragment shader tracks time elapsed since the click and expand a radial wave outward across the 3D surface with a ring and exponential time decay ($e^{-k \Delta t}$) to produce a ripple effect.


## Future work

- Allow user to upload an image and use it to change the texture of the objects
- Make the lighting audio-reactive to music/ user's live microphone input

## AI use

I mainly used AI to better understand graphics concepts and debug issues. I also used it to refine the Level 4 shockwave, and fix the click-position offset. I am responsible for the final code and documentation.

## Credits

- **Spot the cow:** Keenan Crane, public domain; [Keenan Crane's Model Repository](https://www.cs.cmu.edu/~kmcrane/Projects/ModelRepository/).
- **Utah teapot and brick texture:** University of Utah CS 4600 materials (Cem Yuksel); the teapot was created by Martin Newell in 1975.
- **gl-matrix:** Brandon Jones and Colin MacKenzie IV, MIT license.
