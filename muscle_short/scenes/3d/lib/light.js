// scenes/3d/lib/light.js -- shadows that get softer the further the thing that casts them is away (from vortexac_short). Call it before any material compiles.
import * as THREE from 'three';
export function softShadows() {
  const c = THREE.ShaderChunk.shadowmap_pars_fragment, a = c.indexOf('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;'), b = c.indexOf(') * 0.2;', a); if (a < 0 || b < 0) throw new Error('shadow chunk changed');
  THREE.ShaderChunk.shadowmap_pars_fragment = c.slice(0, a) + `
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize; float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2, wide = shadowRadius * texelSize.x, hit = 0., high = 0.;
				for ( int i = 0; i < 7; i ++ ) { vec2 o = shadowCoord.xy + vogelDiskSample( i, 7, phi ) * wide; float h = 1. - texture( shadowMap, vec3( o, shadowCoord.z ) ); hit += h; if ( h > 0. ) high += .10 * h + .30 * ( 1. - texture( shadowMap, vec3( o, shadowCoord.z - .012 ) ) ) + .60 * ( 1. - texture( shadowMap, vec3( o, shadowCoord.z - .045 ) ) ); }
				if ( hit > .001 ) { float r = max( 1.6 * texelSize.x, wide * clamp( high / hit, .05, 1. ) ); shadow = 0.; for ( int i = 0; i < 12; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 12, phi + 1.3 ) * r, shadowCoord.z ) ); shadow /= 12.; }
` + c.slice(b + ') * 0.2;'.length);
}
