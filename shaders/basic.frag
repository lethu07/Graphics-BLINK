#version 300 es
// basic.frag — STUDENT FILE. Decides the color of each pixel.
// Textures each pixel and shades it with ambient and Phong lighting.
precision highp float;

in vec2 vTexCoord;
in vec3 vWorldNormal;   // interpolated normals are no longer unit length: normalize() before use
in vec3 vWorldPosition;

uniform sampler2D uTexture;
uniform bool uHasTexture;     // false if the model has no texture coordinates
uniform vec3 uFallbackColor;  // used when uHasTexture is false
uniform float uTime;          // seconds since the page loaded
uniform float uClickTime;
uniform vec2 uClickPos;
uniform vec2 uViewportSize;
uniform int uLevel;
uniform vec3 uCameraPosition;
uniform vec3 uDirectionalLightDirection;
uniform vec3 uDirectionalLightColor;
uniform float uDirectionalLightIntensity;
uniform vec3 uPointLightPosition;
uniform vec3 uPointLightColor;
uniform float uPointLightIntensity;
uniform vec3 uAmbientLight;
uniform vec3 uMaterialSpecular;
uniform float uShininess;
uniform bool uLightingEnabled;

out vec4 fragColor;

void main() {
  //base color for the pixel comes from the texture, if a texture is present
  //  else a fallback color
  vec3 baseColor = uHasTexture ? texture(uTexture, vTexCoord).rgb : uFallbackColor;

  if (!uLightingEnabled) {
    fragColor = vec4(baseColor, 1.0);
    return;
  }

  vec3 normal = normalize(vWorldNormal);
  vec3 viewDirection = normalize(uCameraPosition - vWorldPosition);
  vec3 color = baseColor * uAmbientLight;

  // Direction points from the surface toward the directional light.
  float directionLength = length(uDirectionalLightDirection);
  vec3 directionalDirection = directionLength > 0.0001
    ? uDirectionalLightDirection / directionLength
    : vec3(0.0, 1.0, 0.0);
  float directionalDiffuse = max(dot(normal, directionalDirection), 0.0);
  vec3 directionalReflection = reflect(-directionalDirection, normal);
  float directionalSpecular = directionalDiffuse > 0.0
    ? pow(max(dot(viewDirection, directionalReflection), 0.0), uShininess)
    : 0.0;
  vec3 directionalRadiance = uDirectionalLightIntensity * uDirectionalLightColor;
  color += baseColor * directionalRadiance * directionalDiffuse;
  color += uMaterialSpecular * directionalRadiance * directionalSpecular;

  vec3 pointOffset = uPointLightPosition - vWorldPosition;
  float pointDistance = length(pointOffset);
  vec3 pointDirection = pointOffset / max(pointDistance, 0.0001);
  float pointDiffuse = max(dot(normal, pointDirection), 0.0);
  vec3 pointReflection = reflect(-pointDirection, normal);
  float pointSpecular = pointDiffuse > 0.0
    ? pow(max(dot(viewDirection, pointReflection), 0.0), uShininess)
    : 0.0;
  float pointAttenuation = 1.0 / (
    1.0 + 0.14 * pointDistance + 0.07 * pointDistance * pointDistance
  );
  vec3 pointRadiance = pointAttenuation * uPointLightIntensity * uPointLightColor;
  color += baseColor * pointRadiance * pointDiffuse;
  color += uMaterialSpecular * pointRadiance * pointSpecular;

  if (uLevel == 4) {
    float pulseAge = uTime - uClickTime;
    if (pulseAge > 0.0 && pulseAge < 2.5) {
      float waveRadius = pulseAge * 2.5;
      // Compare in screen space so the wave starts at the clicked pixel.
      vec2 fragmentPosition = (gl_FragCoord.xy / uViewportSize) * 2.0 - 1.0;
      vec2 screenDelta = (fragmentPosition - uClickPos)
        * vec2(uViewportSize.x / uViewportSize.y, 1.0);
      float distToClick = length(screenDelta);
      float ring = 1.0 - smoothstep(0.0, 0.08, abs(distToClick - waveRadius));
      float decay = exp(-pulseAge * 1.6);
      vec3 neonCyan = vec3(0.0, 1.0, 0.85);
      color += neonCyan * ring * decay * 2.5;
    }
  }

  fragColor = vec4(color, 1.0);
}
