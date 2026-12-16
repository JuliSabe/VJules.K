import astronautUrl from '../assets/models/astronaut.glb?url';
import saturnVUrl from '../assets/models/saturn_v.glb?url';
import apolloUrl from '../assets/models/apollo_lunar_module.glb?url';
import hubbleUrl from '../assets/models/hubble.glb?url';
import voyagerUrl from '../assets/models/voyager_probe.glb?url';

// Modelos 3D incluidos (NASA 3D Resources, dominio público / sin copyright).
// Se cargan con GLTFLoader; cualquier GLB/GLTF adicional se puede cargar desde el HUD.
export const MODELS = [
  {
    id: 'astronaut',
    label: 'Astronauta',
    url: astronautUrl,
    source: 'NASA 3D Resources'
  },
  {
    id: 'saturn-v',
    label: 'Saturn V',
    url: saturnVUrl,
    source: 'NASA 3D Resources'
  },
  {
    id: 'apollo-lm',
    label: 'Módulo Lunar Apolo',
    url: apolloUrl,
    source: 'NASA 3D Resources'
  },
  {
    id: 'hubble',
    label: 'Telescopio Hubble',
    url: hubbleUrl,
    source: 'NASA 3D Resources'
  },
  {
    id: 'voyager',
    label: 'Sonda Voyager',
    url: voyagerUrl,
    source: 'NASA 3D Resources'
  }
];

export const MODEL_LICENSE = 'NASA 3D Resources · dominio público';
