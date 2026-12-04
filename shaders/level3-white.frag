#version 300 es
precision highp float;

in vec2 vTexCoord;
in vec3 vWorldNormal;
in vec3 vWorldPosition;

uniform sampler2D uTexture;
uniform bool uHasTexture;
uniform vec3 uFallbackColor;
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
uniform vec3 uReplacementColor;

out vec4 fragColor;

void main() {
  vec3 baseColor = uHasTexture ? texture(uTexture, vTexCoord).rgb : uFallbackColor;
  float lightestChannel = min(baseColor.r, min(baseColor.g, baseColor.b));
  float whiteMask = smoothstep(0.82, 0.95, lightestChannel);
  baseColor = mix(baseColor, uReplacementColor, whiteMask);

  if (!uLightingEnabled) {
    fragColor = vec4(baseColor, 1.0);
    return;
  }

  vec3 normal = normalize(vWorldNormal);
  vec3 viewDirection = normalize(uCameraPosition - vWorldPosition);
  vec3 color = baseColor * uAmbientLight;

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

  fragColor = vec4(color, 1.0);
}
