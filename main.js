// main.js — STUDENT FILE. Loads a model and its texture, then draws it every frame.
//
// Read this file top to bottom: main() runs the startup steps in order,
// loadModel() shows how we wait for files, and render() draws one frame.

import { parseOBJ } from './obj-loader.js';
import {
  loadText, loadImage, showError, getWebGL2Context, resizeCanvasToDisplaySize,
  createProgram, getUniforms, createAttributeBuffer, createIndexBuffer, createTexture,
  OrbitCamera,
} from './helpers.js';

const { mat3, mat4 } = glMatrix;

// -----------------------------------------------------------------------------
// Settings
// -----------------------------------------------------------------------------

// Each entry in the model dropdown (index.html) must have a matching key here.
const MODELS = {
  spot: { obj: 'models/spot.obj', texture: 'models/spot_texture.png' },
  teapot: { obj: 'models/teapot.obj' }
};

// Must match the layout(location = N) numbers in shaders/basic.vert.
const ATTRIB = {
  position: 0,
  normal: 1,
  texCoord: 2,
};

const BACKGROUND_COLOR = [0.15, 0.15, 0.17, 1.0];
const FALLBACK_COLOR = [1.0, 0.0, 1.0]; // magenta = "no texture coordinates"
const DIRECTIONAL_LIGHT = {
  direction: [-0.45, 0.8, 0.55],
  color: [1.0, 0.84, 0.72],
  intensity: 0.75,
};
const POINT_LIGHT = {
  position: [1.8, 2.2, 2.4],
  color: [0.55, 0.78, 1.0],
  intensity: 1.8,
};
const AMBIENT_LIGHT = [0.2, 0.22, 0.25];
const MATERIAL_SPECULAR = [0.12, 0.12, 0.12];
let materialShininess = 96;
const FIELD_OF_VIEW = (45 * Math.PI) / 180;

// A float has about 7 significant digits. If time grew forever, animations in
// the shader would get choppy after a few hours, so we wrap it around instead.
// const TIME_WRAP_SECONDS = 1000;
// change time_wrap_seconds to use lastclicktime and clickworldpos in level 4 to avoid edge cases
// where the click time is too far in the past and the click world position is no longer relevant.
// This will ensure that the click effect is always visible for a reasonable amount of time after the click event.

// -----------------------------------------------------------------------------
// State shared between the functions below
// -----------------------------------------------------------------------------
let gl;              // the WebGL2 context
let programs;        // base and Level 3 shader programs
let uniformSets;     // uniform locations for each compiled program
let camera;          // OrbitCamera from helpers.js
let currentModel = null; // what render() draws: { vao, indexCount, texture, hasUVs, buffers }
let latestLoadId = 0;    // see loadModel()
let level3Color = [1.0, 0.23, 0.55];
let currentLevel = '0';
let lastClickTime = -100.0;
let clickScreenPos = [0.0, 0.0];

// -----------------------------------------------------------------------------
// Startup
// -----------------------------------------------------------------------------

// main() is async, so any error inside it becomes a rejected Promise.
// .catch(showError) puts that error on the page instead of failing silently.
main().catch(showError);

async function main() {
  const canvas = document.getElementById('canvas');
  gl = getWebGL2Context(canvas);
  gl.enable(gl.DEPTH_TEST);
  canvas.addEventListener('click', (event) => {
    const bounds = canvas.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return;

    clickScreenPos = [
      ((event.clientX - bounds.left) / bounds.width) * 2.0 - 1.0,
      1.0 - ((event.clientY - bounds.top) / bounds.height) * 2.0,
    ];
    lastClickTime = performance.now() / 1000.0;
  });
  // Back-face culling stays OFF: the teapot has open edges (around the lid and
  // spout), and culling would make the inside of those openings disappear.

  // Step 1: load both shader files *at the same time*, then wait for both.
  // Promise.all resolves when every promise in the list has resolved.
  const [vertexSource, fragmentSources] = await Promise.all([
    loadText('shaders/basic.vert'),
    Promise.all([
      loadText('shaders/basic.frag'),
      loadText('shaders/level3-white.frag'),
    ]),
  ]);
  programs = Object.fromEntries(
    ['base', 'white'].map((name, index) => [
      name, createProgram(gl, vertexSource, fragmentSources[index]),
    ])
  );
  const uniformNames = [
    'uModel', 'uView', 'uProjection', 'uNormalMatrix',
    'uTexture', 'uHasTexture', 'uFallbackColor', 'uTime',
    'uCameraPosition', 'uDirectionalLightDirection', 'uDirectionalLightColor',
    'uDirectionalLightIntensity', 'uPointLightPosition', 'uPointLightColor',
    'uPointLightIntensity', 'uAmbientLight', 'uMaterialSpecular', 'uShininess',
    'uLightingEnabled', 'uReplacementColor', 'uClickTime', 'uClickPos',
    'uViewportSize', 'uLevel',
  ];
  uniformSets = Object.fromEntries(
    Object.entries(programs).map(([name, activeProgram]) => [
      name, getUniforms(gl, activeProgram, uniformNames),
    ])
  );

  camera = new OrbitCamera(canvas);

  // Step 2: load the first model. `await` pauses main() here until the OBJ
  // file AND its texture image have both arrived, so render() never runs
  // with a missing texture (the classic "black model" bug).
  const modelSelect = document.getElementById('model-select');
  const levelSelect = document.getElementById('level-select');
  const lightControls = document.getElementById('light-controls');
  const level3Controls = document.getElementById('level3-controls');
  const level4Instructions = document.getElementById('level4-instructions');
  const level3ColorInput = document.getElementById('level3-color');
  currentLevel = levelSelect.value;
  lightControls.hidden = currentLevel !== '2';
  level3Controls.hidden = currentLevel !== '3';
  level4Instructions.hidden = currentLevel !== '4';
  level3Color = hexColorToRgb(level3ColorInput.value);
  await loadModel(modelSelect.value);

  // Step 3: hook up the page controls.
  modelSelect.addEventListener('change', () => {
    loadModel(modelSelect.value).catch(showError);
  });
  levelSelect.addEventListener('change', () => {
    const previousLevel = currentLevel;
    currentLevel = levelSelect.value;
    lightControls.hidden = currentLevel !== '2';
    level3Controls.hidden = currentLevel !== '3';
    level4Instructions.hidden = currentLevel !== '4';

    // reload or swap teapot texture only when crossing between level 0 and levels 1 through 3
    // because the teapot has bricks for level 0 and fabric for upper levels
    const textureChanged = (previousLevel === '0') !== (currentLevel === '0');
    if (textureChanged && modelSelect.value === 'teapot') {
      if (currentModel && currentModel.name === 'teapot') {
        loadModelTexture('teapot').catch(showError);
      } else {
        loadModel('teapot').catch(showError);
      }
    }
  });
  level3ColorInput.addEventListener('input', () => {
    level3Color = hexColorToRgb(level3ColorInput.value);
  });
  bindVectorControls('point-light', POINT_LIGHT.position);
  bindVectorControls('directional-light', DIRECTIONAL_LIGHT.direction);
  const shininessInput = document.getElementById('material-shininess');
  const shininessOutput = document.getElementById('material-shininess-value');
  shininessInput.addEventListener('input', () => {
    materialShininess = Number(shininessInput.value);
    shininessOutput.value = String(materialShininess);
  });
  document.getElementById('reset-view').addEventListener('click', () => camera.reset());

  // Step 4: everything is ready, so start drawing.
  requestAnimationFrame(render);
}

function hexColorToRgb(hex) {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!match) throw new Error(`Invalid Level 3 color "${hex}".`);
  return [1, 2, 3].map((index) => parseInt(match[index], 16) / 255);
}

function bindVectorControls(idPrefix, vector) {
  ['x', 'y', 'z'].forEach((axis, index) => {
    const input = document.getElementById(`${idPrefix}-${axis}`);
    const output = document.getElementById(`${idPrefix}-${axis}-value`);
    input.addEventListener('input', () => {
      vector[index] = Number(input.value);
      output.value = vector[index].toFixed(2);
    });
  });
}

// -----------------------------------------------------------------------------
// Loading a model
// -----------------------------------------------------------------------------

async function loadModel(name) {
  const files = MODELS[name];
  if (!files) throw new Error(`No model named "${name}" in MODELS (main.js).`);

  // If the user picks another model before this one finishes loading, the
  // newer request should win. Each call takes a ticket number; when the files
  // arrive we check that our ticket is still the latest.
  const loadId = ++latestLoadId;
  setStatus(`Loading ${name}…`);

  // Start both downloads at once and wait for both to finish.
  const [objText, image] = await Promise.all([
    loadText(files.obj),
    loadImage(getTexturePath(name)),
  ]);
  if (loadId !== latestLoadId) return; // a newer loadModel() call took over

  const mesh = parseOBJ(objText);
  const newModel = uploadModel(mesh, image, name);

  // Swap in the new model only now that it is complete. Until this line,
  // render() keeps drawing the previous one.
  if (currentModel) deleteModel(currentModel);
  currentModel = newModel;
  camera.reset();

  const triangles = mesh.indices.length / 3;
  const vertices = mesh.positions.length / 3;
  setStatus(`${name}: ${triangles.toLocaleString()} triangles, ${vertices.toLocaleString()} vertices`);
}

function getTexturePath(name) {
  if (name === 'teapot') {
    return document.getElementById('level-select').value === '0'
      ? 'models/bricks.png'
      : 'models/fabrics.png';
  }
  return MODELS[name].texture;
}

async function loadModelTexture(name) {
  const loadId = ++latestLoadId;
  setStatus(`Loading ${name} texture…`);

  const image = await loadImage(getTexturePath(name));
  if (loadId !== latestLoadId || !currentModel || currentModel.name !== name) return;

  const texture = createTexture(gl, image);
  gl.deleteTexture(currentModel.texture);
  currentModel.texture = texture;
  setStatus(
    `${name}: ${currentModel.triangleCount.toLocaleString()} triangles, ` +
    `${currentModel.vertexCount.toLocaleString()} vertices`
  );
}

/** Copy mesh data and the texture image into GPU memory. */
function uploadModel(mesh, image, name) {
  // A vertex array object (VAO) records which buffers feed which attributes,
  // so drawing later only needs gl.bindVertexArray(vao).
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffers = [
    createAttributeBuffer(gl, ATTRIB.position, mesh.positions, 3),
    createAttributeBuffer(gl, ATTRIB.normal, mesh.normals, 3),
    createAttributeBuffer(gl, ATTRIB.texCoord, mesh.uvs, 2),
    createIndexBuffer(gl, mesh.indices),
  ];
  gl.bindVertexArray(null);

  return {
    name,
    vao,
    buffers,
    indexCount: mesh.indices.length,
    triangleCount: mesh.indices.length / 3,
    vertexCount: mesh.positions.length / 3,
    texture: createTexture(gl, image),
    hasUVs: mesh.hasUVs,
  };
}

/** Free the GPU memory of a model we no longer draw. */
function deleteModel(model) {
  gl.deleteVertexArray(model.vao);
  model.buffers.forEach((buffer) => gl.deleteBuffer(buffer));
  gl.deleteTexture(model.texture);
}

function setStatus(text) {
  document.getElementById('status').textContent = text;
}

// -----------------------------------------------------------------------------
// Drawing
// -----------------------------------------------------------------------------

// The browser calls render() once per screen refresh (usually 60 times a
// second) and passes the time in milliseconds since the page loaded.
function render(timeMs) {
  resizeCanvasToDisplaySize(gl.canvas);
  gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
  gl.clearColor(...BACKGROUND_COLOR);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  // --- Matrices ---
  // The loader already centered the model and scaled it to fit in [-1, 1],
  // so the model matrix starts as the identity.
  const model = mat4.create();
  const view = camera.getViewMatrix();
  const aspect = gl.canvas.width / gl.canvas.height;
  const projection = mat4.perspective(mat4.create(), FIELD_OF_VIEW, aspect, 0.05, 100);
  // Normals need the inverse transpose of the model matrix so they stay
  // perpendicular to the surface under non-uniform scaling.
  const normalMatrix = mat3.normalFromMat4(mat3.create(), model);

  const activeProgramName = currentLevel === '3' ? 'white' : 'base';
  const uniforms = uniformSets[activeProgramName];
  gl.useProgram(programs[activeProgramName]);
  gl.uniformMatrix4fv(uniforms.uModel, false, model);
  gl.uniformMatrix4fv(uniforms.uView, false, view);
  gl.uniformMatrix4fv(uniforms.uProjection, false, projection);
  gl.uniformMatrix3fv(uniforms.uNormalMatrix, false, normalMatrix);
  gl.uniform1f(uniforms.uTime, timeMs / 1000); // removing %TIME_WRAP_SECONDS to avoid edge cases
  // Keep shader time and click timestamps on the same unwrapped clock.
  gl.uniform1f(uniforms.uClickTime, lastClickTime);
  gl.uniform2fv(uniforms.uClickPos, clickScreenPos);
  gl.uniform2f(uniforms.uViewportSize, gl.canvas.width, gl.canvas.height);
  gl.uniform1i(uniforms.uLevel, Number(currentLevel));

  // --- Phong lighting ---
  gl.uniform3fv(uniforms.uCameraPosition, camera.getPosition());
  gl.uniform3fv(uniforms.uDirectionalLightDirection, DIRECTIONAL_LIGHT.direction);
  gl.uniform3fv(uniforms.uDirectionalLightColor, DIRECTIONAL_LIGHT.color);
  gl.uniform1f(uniforms.uDirectionalLightIntensity, DIRECTIONAL_LIGHT.intensity);
  gl.uniform3fv(uniforms.uPointLightPosition, POINT_LIGHT.position);
  gl.uniform3fv(uniforms.uPointLightColor, POINT_LIGHT.color);
  gl.uniform1f(uniforms.uPointLightIntensity, POINT_LIGHT.intensity);
  gl.uniform3fv(uniforms.uAmbientLight, AMBIENT_LIGHT);
  gl.uniform3fv(uniforms.uMaterialSpecular, MATERIAL_SPECULAR);
  gl.uniform1f(uniforms.uShininess, materialShininess);

  gl.uniform1i(uniforms.uLightingEnabled, currentLevel === '0' ? 0 : 1);
  if (activeProgramName === 'white') {
    gl.uniform3fv(uniforms.uReplacementColor, level3Color);
  }

  // --- Texture ---
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, currentModel.texture);
  gl.uniform1i(uniforms.uTexture, 0); // the sampler reads from texture unit 0
  gl.uniform1i(uniforms.uHasTexture, currentModel.hasUVs ? 1 : 0);
  gl.uniform3fv(uniforms.uFallbackColor, FALLBACK_COLOR);

  // --- Draw ---
  gl.bindVertexArray(currentModel.vao);
  gl.drawElements(gl.TRIANGLES, currentModel.indexCount, gl.UNSIGNED_INT, 0);
  gl.bindVertexArray(null);

  requestAnimationFrame(render);
}
