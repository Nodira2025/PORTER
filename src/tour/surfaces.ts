import * as T from "three";

// Portion of a measured texture in pixels. A relief is a real mesh, so the
// projecting lip, corrugation etc. change silhouette when the viewer moves.
export function relief(
  size: [number, number],
  rect: [number, number, number, number],
  segments: [number, number] = [1, 1],
  depth?: (u: number, v: number) => number,
) {
  const [left, top, right, bottom] = rect;
  const geometry = new T.PlaneGeometry(1, 1, ...segments);
  const { uv, position } = geometry.attributes;
  for (let n = 0; n < uv.count; n++) {
    const u = uv.getX(n),
      v = uv.getY(n);
    if (depth) position.setZ(n, depth(u, v));
    uv.setXY(
      n,
      (left + u * (right - left)) / size[0],
      1 - (bottom + v * (top - bottom)) / size[1],
    );
  }
  if (depth) geometry.computeVertexNormals();
  return geometry;
}

// The structure never moves. Sample local light on the vertex grid, leaving
// the high-frequency wood grain and the view-dependent reflections per pixel.
// This avoids many full-screen light passes on phones.
export function houseFinish(
  env: T.Texture,
  display: T.Texture,
  front: T.Texture,
) {
  const vertexShader = `
 varying vec2 st;
 varying vec3 world, normalW, incident;
 vec3 lamp(vec3 origin, vec3 color, float power) {
  vec3 delta=origin-world;
  float d2=dot(delta,delta);
  float cosine=max(0.,dot(normalW,delta*inversesqrt(max(d2,.001))));
  return color * power * (cosine+.095) / (.40+d2);
 }
 void main(){
   st=uv;
   mat4 transform=modelMatrix*instanceMatrix;
   world=(transform*vec4(position,1.)).xyz;
   mat3 axes=mat3(transform);
   normalW=normalize(axes*(normal/vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]))));
   vec3 amber=vec3(1.,.61,.31);
   vec3 gold=vec3(1.,.82,.51);
   incident=vec3(.10,.073,.052)+max(normalW.y,0.)*.085;
   if(world.z>-.9){
    incident+=vec3(.22,.31,.48)*(.72+.28*normalW.y);
    incident+=lamp(vec3(-2.,5.35,1.6),amber,5.);
    incident+=lamp(vec3(3.85,2.42,1.06),gold,2.2);
   }
   if(world.z<.6&&world.z>-16.5){
    float aisle=clamp(round((-world.z-4.05)/2.45),0.,4.);
    float z=-4.05-2.45*aisle;
    incident+=lamp(vec3(4.54,2.42,z),amber,2.85);
    incident+=lamp(vec3(2.08,3.48,z),gold,2.50);
    incident+=lamp(vec3(-1.4,2.19,clamp(world.z,-9.4,-5.6)),vec3(1.,.84,.49),2.0);
    incident+=lamp(vec3(-.48,3.35,clamp(world.z,-10.7,-4.17)),amber,1.42);
    incident+=lamp(vec3(-3.46,3.46,-13.43),vec3(1.,.56,.32),5.);
    incident+=lamp(vec3(-2.8,3.1,-2.),amber,3.4);
    incident+=lamp(vec3(3.91,2.77,-1.25),gold,2.3);
    incident+=lamp(vec3(-.91,2.46,-15.5),amber,4.);
    incident+=lamp(vec3(5.3,2.55,-13.7),amber,3.);
    // Interception of light by the solid flanks of the bar.
    if(world.x<-.53&&world.x>-4.58&&world.z<-3.72&&world.z>-11.23&&world.y<1.09)
      incident*=.44;
    incident*=1.-.48*smoothstep(3.72,4.5,world.y);
   }
   if(world.z<-15.7){
    incident+=vec3(.1,.14,.24)*(.65+.35*normalW.y);
    incident+=lamp(vec3(.52,2.21,-24.45),vec3(1.,.15,.24),3.);
    incident+=lamp(vec3(clamp(world.x,-4.,4.),3.32,-21.85),amber,2.8);
    incident+=lamp(vec3(clamp(world.x,-4.,4.),3.32,-18.22),amber,2.5);
   }
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`;
  const fragmentShader = `
 uniform sampler2D diffuseMap,environment,shelfMap,frontMap;
 uniform vec3 tint;
 uniform vec2 tile;
 uniform float reflectivity,blur;
 varying vec2 st;
 varying vec3 world,normalW,incident;
 vec3 planar(vec3 ray,vec3 center,vec3 normal,vec3 along,vec2 size,sampler2D textureMap,float level){
   float d=dot(normal,ray);
   if(abs(d)<.001)return vec3(0.);
   float dist=dot(center-world,normal)/d;
   if(dist<0.)return vec3(0.);
   vec3 h=world+ray*dist-center;
   vec2 uv=vec2(dot(h,along),h.y)/size+.5;
   vec2 inside=smoothstep(vec2(0.),vec2(.09),min(uv,1.-uv));
   return textureLod(textureMap,clamp(uv,.002,.998),level).rgb*inside.x*inside.y;
 }
 void main(){
  vec3 N=normalize(normalW);
  vec3 eye=normalize(cameraPosition-world);
  vec3 base=tint;
  #ifdef MAPPED
    vec3 grain=texture2D(diffuseMap,st*tile).rgb;
    base*=grain;
  #endif
  vec3 result=incident*base;
  #ifdef POLISHED
    vec3 ray=reflect(-eye,N);
    float fresnel=pow(max(0.,1.-abs(dot(N,eye))),3.);
    float shine=reflectivity*(.42+.84*fresnel);
    #ifdef METALLIC
      shine=reflectivity;
    #endif
    #ifdef MAPPED
      ray.xz+=(grain.rg-.25)*.065;
      shine*=.76+min(.7,grain.g);
    #endif
    vec2 sampleAt=vec2(atan(ray.z,ray.x)*.15915494+.5,asin(clamp(ray.y,-1.,1.))*.31830989+.5);
    vec3 reflected=textureLod(environment,sampleAt,blur).rgb;
    #ifdef METALLIC
      result=result*.17+shine*reflected*tint*2.9;
      result+=pow(max(0.,dot(ray,normalize(vec3(-.21,.68,.61)))),36.)*tint*1.5;
      result+=pow(max(0.,dot(ray,normalize(vec3(1.,.3,.12)))),48.)*tint*1.2;
    #else
      if(world.z>0.){
       reflected=planar(ray,vec3(-.6,3.175,0.),vec3(0.,0.,1.),vec3(1.,0.,0.),vec2(12.,6.35),frontMap,blur+1.2);
      }else if(world.z>-16.&&N.y>.8){
       reflected+=planar(ray,vec3(-2.31,2.17,-7.52),vec3(1.,0.,0.),vec3(0.,0.,-1.),vec2(4.2,2.1),shelfMap,blur)*1.45;
      }
      result+=shine*reflected;
    #endif
  #endif
  gl_FragColor=vec4(result,1.);
  #include <colorspace_fragment>
 }`;
  return function finish(
    tint: string,
    map?: T.Texture,
    reflectivity = 0,
    blur = 3,
    metal = false,
  ) {
    return new T.ShaderMaterial({
      defines: {
        ...(map ? { MAPPED: 1 } : {}),
        ...(reflectivity ? { POLISHED: 1 } : {}),
        ...(metal ? { METALLIC: 1 } : {}),
      },
      uniforms: {
        tint: { value: new T.Color(tint) },
        tile: { value: map?.repeat || new T.Vector2(1, 1) },
        diffuseMap: { value: map || null },
        environment: { value: env },
        shelfMap: { value: display },
        frontMap: { value: front },
        reflectivity: { value: reflectivity },
        blur: { value: blur },
      },
      vertexShader,
      fragmentShader,
    });
  };
}
