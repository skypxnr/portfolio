// Reader for EveryWay's fitted assembly: every node has an identity transform and
// one primitive with float POSITION/NORMAL, Uint16 indices, and a base color.

export async function loadParts(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load the venue model (${response.status})`);
  const buffer = await response.arrayBuffer();
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error("Venue model is not a GLB file");
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength)));
  const binStart = 20 + jsonLength + 8;

  const read = (accessorIndex) => {
    const accessor = json.accessors[accessorIndex];
    const bufferView = json.bufferViews[accessor.bufferView];
    const offset = binStart + (bufferView.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    const width = { SCALAR: 1, VEC3: 3 }[accessor.type];
    const length = accessor.count * width;
    const slice = buffer.slice(offset, offset + length * (accessor.componentType === 5126 ? 4 : 2));
    return accessor.componentType === 5126 ? new Float32Array(slice) : new Uint16Array(slice);
  };

  return json.scenes[json.scene ?? 0].nodes.map((nodeIndex) => {
    const node = json.nodes[nodeIndex];
    const primitive = json.meshes[node.mesh].primitives[0];
    const material = json.materials[primitive.material];
    const positions = read(primitive.attributes.POSITION);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < positions.length; i += 3) {
      for (let k = 0; k < 3; k += 1) {
        min[k] = Math.min(min[k], positions[i + k]);
        max[k] = Math.max(max[k], positions[i + k]);
      }
    }
    return {
      name: node.name,
      label: node.extras?.label ?? node.name,
      inspectId: node.extras?.inspectId ?? null,
      color: material.pbrMetallicRoughness.baseColorFactor.slice(0, 3),
      positions,
      indices: read(primitive.indices),
      min,
      max,
    };
  });
}
