type Point = [number, number, number];
type Face = { points: Point[]; material: number };

const subtract = (a: Point, b: Point): Point => a.map((value, axis) => value - b[axis]) as Point;
const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Point, b: Point) => a.reduce((sum, value, axis) => sum + value * b[axis], 0);
const unit = (point: Point): Point => point.map(value => value / Math.hypot(...point)) as Point;

function foldedSolid(outline: Point[], ridge: Point, material: number): Face[] {
  const center = outline.reduce((sum, point) => sum.map((value, axis) => value + point[axis] / outline.length) as Point, [0, 0, 0] as Point);
  const inset = (point: Point, z: number): Point => [center[0] + (point[0] - center[0]) * .976, center[1] + (point[1] - center[1]) * .976, z];
  const front = outline.map(point => inset(point, point[2] + 2));
  // Taper the rear face so both inner glass edges catch light at rest.
  const rearOffset = material === 0 ? 13 : -13;
  const back = outline.map(([x, y, z]): Point => [
    x + rearOffset, center[1] + (y - center[1]) * .90, z - 40,
  ]);
  const backInset = back.map(point => inset(point, point[2] - 2));
  const faces = outline.flatMap((point, index): Face[] => {
    const next = (index + 1) % outline.length;
    return [
      { points: [front[index], front[next], ridge], material },
      { points: [point, outline[next], front[next], front[index]], material },
      { points: [back[index], back[next], outline[next], point], material },
      { points: [backInset[index], backInset[next], back[next], back[index]], material },
    ];
  });
  const rearRidge: Point = [ridge[0] + rearOffset, ridge[1], -44];
  backInset.forEach((point, index) => {
    faces.push({ points: [point, backInset[(index + 1) % backInset.length], rearRidge], material });
  });
  const interior: Point = [center[0], center[1], -2];
  return faces.map(face => {
    const normal = cross(subtract(face.points[1], face.points[0]), subtract(face.points[2], face.points[0]));
    return dot(normal, subtract(face.points[0], interior)) < 0 ? { ...face, points: [...face.points].reverse() } : face;
  });
}

function geometry() {
  const vertices: number[] = [];
  const push = (position: Point, normal: Point, material: number) => vertices.push(...position, ...normal, material);
  const crownedFace = (a: Point, b: Point, c: Point, material: number) => {
    const across = subtract(b,a), down = subtract(c,a);
    const normal = unit(cross(across,down));
    const divisions = 12;
    const curvature = 0.8;
    const sample = (i: number,j: number) => {
      const u = i/divisions, v = j/divisions, w = 1-u-v;
      // A gently crowned glaze surface catches a continuous reflection across each fold.
      const crown = curvature*27*u*v*w;
      const position = a.map((value,axis) => value + across[axis]*u + down[axis]*v + normal[axis]*crown) as Point;
      const tangentU = across.map((value,axis) => value + normal[axis]*curvature*27*v*(1-2*u-v)) as Point;
      const tangentV = down.map((value,axis) => value + normal[axis]*curvature*27*u*(1-u-2*v)) as Point;
      push(position,unit(cross(tangentU,tangentV)),material);
    };
    for (let i = 0; i < divisions; i++) for (let j = 0; j < divisions-i; j++) {
      sample(i,j); sample(i+1,j); sample(i,j+1);
      if (i+j < divisions-1) { sample(i+1,j); sample(i+1,j+1); sample(i,j+1); }
    }
  };
  const faces = [
    ...foldedSolid([[-12, -171, 18], [-152, -18, 18], [-22, 87, 18]], [-16, -32, 52], 0),
    ...foldedSolid([[28, -76, 18], [166, 30, 18], [20, 179, 18]], [25, 45, 52], 1),
  ];
  for (const face of faces) {
    const normal = unit(cross(subtract(face.points[1], face.points[0]), subtract(face.points[2], face.points[0])));
    for (let i = 1; i < face.points.length - 1; i++) {
      if (face.points.length === 3) {
        crownedFace(face.points[0],face.points[i],face.points[i+1],face.material);
        continue;
      }
      for (const point of [face.points[0], face.points[i], face.points[i + 1]]) push(point, normal, face.material);
    }
  }
  const pointAt = (latitude: number, longitude: number): Point => [Math.sin(latitude) * Math.cos(longitude), Math.cos(latitude), Math.sin(latitude) * Math.sin(longitude)];
  for (let row = 0; row < 24; row++) {
    for (let col = 0; col < 40; col++) {
      const a = pointAt(row * Math.PI / 24, col * Math.PI / 20);
      const b = pointAt((row + 1) * Math.PI / 24, col * Math.PI / 20);
      const c = pointAt((row + 1) * Math.PI / 24, (col + 1) * Math.PI / 20);
      const d = pointAt(row * Math.PI / 24, (col + 1) * Math.PI / 20);
      for (const normal of [a, c, b, a, d, c]) push(normal.map(value => value * 19) as Point, normal, 2);
    }
  }
  return new Float32Array(vertices);
}

const vertexSource = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute float aMaterial;
uniform vec3 uAngles;
uniform vec2 uFloat;
uniform float uBreath;
varying vec3 vPosition;
varying vec3 vNormal;
varying vec3 vLocal;
varying float vMaterial;
vec3 rotate(vec3 p) {
  vec3 c = cos(uAngles), s = sin(uAngles);
  p = vec3(p.x*c.y+p.z*s.y, p.y, p.z*c.y-p.x*s.y);
  p = vec3(p.x, p.y*c.x-p.z*s.x, p.y*s.x+p.z*c.x);
  return vec3(p.x*c.z-p.y*s.z, p.x*s.z+p.y*c.z, p.z);
}
void main() {
  vec3 position = aPosition;
  if (aMaterial > 1.5) {
    // The core shares the orbit of the folds, without an independent bobbing offset.
    vPosition = rotate(position + vec3(0., 0., 52.)) + vec3(0., -19., 0.);
  } else {
    position.y += 19.;
    vPosition = rotate(position * uBreath);
    vPosition.y += -19. + (aMaterial < .5 ? uFloat.x : uFloat.y);
  }
  vNormal = rotate(aNormal);
  vLocal = aPosition;
  vMaterial = aMaterial;
  float depth = 850. - vPosition.z;
  gl_Position = vec4(vPosition.x * 850./260., -(vPosition.y-2.) * 850./260., 1.105263 * depth - 210.5263, depth);
}`;

const fragmentSource = `
precision highp float;
varying vec3 vPosition;
varying vec3 vNormal;
varying vec3 vLocal;
varying float vMaterial;

float softbox(float distanceToCenter, float width) {
  float d = distanceToCenter / width;
  return exp(-d*d);
}

vec3 pearl(vec3 n, vec3 v) {
  float facing = max(dot(n,v),0.);
  float key = max(dot(n,normalize(vec3(-.38,-.46,.8))),0.);
  vec3 tint = mix(vec3(.38,.59,.66),vec3(.59,.49,.7),n.x*.5+.5);
  vec3 color = mix(vec3(.28,.32,.4),vec3(.90,.94,.97),smoothstep(.05,.94,key));
  color = mix(color,tint,.25);
  color += .18*pow(key,12.) + .23*softbox(facing-.36,.16);
  color += .22*softbox(n.y+.62,.08)*softbox(n.x+.18,.42);
  return mix(tint*.7,color,smoothstep(.0,.27,facing));
}

void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(vec3(0.,0.,850.)-vPosition);
  if (dot(n,v) < 0.) n = -n;
  if (vMaterial > 1.5) {
    gl_FragColor = vec4(pearl(n,v),1.);
    return;
  }

  bool cyan = vMaterial < .5;
  float facing = clamp(dot(n,v),0.,1.);
  vec3 reflected = reflect(-v,n);
  vec3 transmitted = refract(-v,n,1./1.49);
  // Tint the transmitted studio light by the depth and slope of the facet.
  float height = clamp(.5 - (vLocal.y + (cyan ? 42. : -52.))/275.,0.,1.);
  float light = clamp(.16 + .48*height - .7*n.y - .21*transmitted.y,0.,1.);
  vec3 deep = cyan ? vec3(.00,.45,.54) : vec3(.24,.075,.46);
  vec3 pale = cyan ? vec3(.33,.76,.79) : vec3(.63,.48,.81);
  vec3 color = mix(deep,pale,light);
  float edge = pow(1.-facing,3.);
  color *= .8 + .2*smoothstep(.0,.7,facing);

  // A wide diagonal strip light and its narrower reflection on the polished rim.
  float panel = dot(vLocal.xy,vec2(.8,.6)) - (cyan ? -95. : 92.);
  panel += 48.*reflected.x + 6.*reflected.y;
  float shine = .48*softbox(panel,44.) + .30*softbox(panel,13.);
  float rim = softbox(reflected.x + reflected.y*.4 - .64,.12);
  float glint = .22*rim + .48*edge;
  float bevel = softbox(abs(vLocal.z+2.)-21.,.85);
  float highlight = shine*(cyan ? .19 : .90)*facing + glint + .34*bevel;
  color = mix(color,vec3(.995,.995,1.),min(highlight,1.));
  // Let the actual honeycomb show through the broad faces. The thicker
  // edges and reflected strip light transmit less of the background.
  float opacity = mix(.73, .97, clamp(1.-smoothstep(.18,.95,facing) + highlight,0.,1.));
  gl_FragColor = vec4(color * opacity, opacity);
}`;

/** A small GPU renderer: real surface normals, depth testing and distinct material responses. */
export function createClashSculptureRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error("Clash sculpture shader:", gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };
  const vertex = compile(gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
  if (!vertex || !fragment) {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    return null;
  }
  const program = gl.createProgram()!;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error("Clash sculpture program:", gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  const vertices = geometry();
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.useProgram(program);
  for (const [name, size, offset] of [["aPosition",3,0],["aNormal",3,12],["aMaterial",1,24]] as const) {
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 28, offset);
  }
  const angles = gl.getUniformLocation(program,"uAngles");
  const float = gl.getUniformLocation(program,"uFloat");
  const breath = gl.getUniformLocation(program,"uBreath");
  gl.enable(gl.DEPTH_TEST);
  // The brand geometry uses screen-space Y, so projection reverses winding.
  gl.frontFace(gl.CW);
  gl.clearColor(0,0,0,0);
  return {
    draw(pitch: number, yaw: number, roll: number, elapsed: number, motion: number) {
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(angles,pitch,yaw,roll);
      const lift = Math.sin(elapsed*.72)*12*motion;
      gl.uniform2f(float,lift,-lift);
      gl.uniform1f(breath,1+Math.sin(elapsed*.72)*.008*motion);
      gl.drawArrays(gl.TRIANGLES,0,vertices.length/7);
    },
    dispose() { gl.deleteBuffer(buffer); gl.deleteProgram(program); },
  };
}
