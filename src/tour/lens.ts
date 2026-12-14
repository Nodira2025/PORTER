import {
  DepthTexture,
  Mesh,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  WebGLRenderTarget,
  WebGLRenderer,
  LinearMipmapLinearFilter,
  Vector2,
} from "three";

// Use the same colour response at both resolutions. The stationary pass
// adds antialiasing, depth-based contact shadows and highlight diffusion.
export function interiorLens(
  renderer: WebGLRenderer,
  camera: PerspectiveCamera,
) {
  const size = new Vector2();
  const target = new WebGLRenderTarget(1, 1, {
    colorSpace: SRGBColorSpace,
    depthTexture: new DepthTexture(1, 1),
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    samples: Math.min(2, renderer.capabilities.maxSamples),
  });
  const preview = new WebGLRenderTarget(1, 1, { colorSpace: SRGBColorSpace });
  const screen = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const material = new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      frameMap: { value: target.texture },
      depthMap: { value: target.depthTexture },
      planes: { value: new Vector2(camera.near, camera.far) },
      size: { value: size },
      amount: { value: 0 },
      detailed: { value: true },
    },
    vertexShader: `
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D frameMap,depthMap;
      uniform vec2 size,planes;
      uniform float amount;
      uniform bool detailed;
      float depth(vec2 p){
        float v=texture2D(depthMap,p).r;
        return planes.x*planes.y/mix(planes.y,planes.x,v);
      }
      float corner(vec2 delta,float z,float r){
        float a=z-depth(st+delta);
        float b=z-depth(st-delta);
        // Opposite samples cancel on sloped but otherwise flat surfaces.
        return smoothstep(.002,.046,a+b)*(1.-smoothstep(.04,r,max(abs(a),abs(b))));
      }
      void main(){
        vec3 color=textureLod(frameMap,st,0.).rgb;
        if(detailed){
        float z=depth(st);
        vec2 r=vec2(clamp(size.y*.037/max(z,.35),2.,24.))/size;
        float occlusion=corner(r*vec2(.5,0),z,.17)+corner(r*vec2(0,.5),z,.17)
                       +corner(r*vec2(.71,.71),z,.3)+corner(r*vec2(.71,-.71),z,.3);
        color*=1.-occlusion*.102;
        // Avoid unnaturally hard highlights on polished fittings and glass.
        vec3 halo=textureLod(frameMap,st,3.3).rgb*.46+textureLod(frameMap,st,5.15).rgb*.54;
        float brightness=dot(halo,vec3(.68,.28,.04));
        color+=halo*.36*smoothstep(.075,.62,brightness);
        }else color*=1.035;
        float lum=dot(color,vec3(.2126,.7152,.0722));
        color=mix(vec3(lum),color,.865);
        color*=mix(vec3(.87,.96,1.09),vec3(1.08,1.025,.974),smoothstep(.009,.25,lum));
        color=1.19*color/(1.+.23*color);
        vec2 p=st-.5;
        color*=1.-dot(p,p)*.53;
        color+=vec3(.0022,.0029,.0034);
        gl_FragColor=vec4(mix(textureLod(frameMap,st,0.).rgb,color,amount),1.);
        #include <colorspace_fragment>
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy, vec2(.06711,.005837))))-.5;
        gl_FragColor.rgb+=amount*grain*.019;
      }`,
  });
  const mesh = new Mesh(new PlaneGeometry(2, 2), material);
  const image = new Scene();
  image.add(mesh);
  return {
    render(scene: Scene, moving: boolean) {
      renderer.getDrawingBufferSize(size);
      const output = moving ? preview : target;
      output.setSize(size.x, size.y);
      material.uniforms.frameMap.value = output.texture;
      material.uniforms.detailed.value = !moving;
      material.uniforms.depthMap.value = moving ? null : target.depthTexture;
      material.uniforms.amount.value = Math.max(
        0,
        Math.min(1, (2 - camera.position.z) * 0.45),
      );
      renderer.setRenderTarget(output);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(image, screen);
    },
    dispose() {
      preview.dispose();
      target.dispose();
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
