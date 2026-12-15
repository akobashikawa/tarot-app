// Ciclo de variantes de descripción (SPEC 22/28/29/46): una sola fábrica para
// la carta y la posición. Vive en ui/ porque usa la reactividad de Vue, que se
// resuelve del global al construir el ciclo (así las pruebas pueden inyectar
// el paquete `vue` sin un bundler).

import { orientationOf } from '../core/orientation.js';
import { buildDescriptionVariants, getAdjacentDescriptionVariant } from '../core/descriptions.js';

export const createDescriptionCycler = ({ source, definitions, resetIndex }) => {
  const { ref, computed, watch } = globalThis.Vue;

  const variants = computed(() => buildDescriptionVariants(source.value, definitions));
  const index = ref(0);
  const count = computed(() => variants.value.length);
  const variant = computed(() => variants.value[index.value] ?? null);
  const canCycle = computed(() => count.value > 1);

  const reset = () => {
    index.value = resetIndex(variants.value, source.value);
  };

  // Cambiar de entidad u orientación devuelve el ciclo a su variante inicial.
  watch(source, reset);
  watch(() => orientationOf(source.value), reset);
  // Red de seguridad si la lista de variantes mengua sin cambiar la fuente.
  watch(count, (nextCount) => {
    if (index.value >= nextCount) index.value = 0;
  });

  return {
    index,
    variants,
    variant,
    count,
    canCycle,
    text: computed(() => variant.value?.text ?? ''),
    label: computed(() => variant.value?.label ?? ''),
    previousLabel: computed(() =>
      getAdjacentDescriptionVariant(variants.value, index.value, -1)?.label ?? ''),
    nextLabel: computed(() =>
      getAdjacentDescriptionVariant(variants.value, index.value, 1)?.label ?? ''),
    previous: () => {
      if (count.value > 1) index.value = (index.value - 1 + count.value) % count.value;
    },
    next: () => {
      if (count.value > 1) index.value = (index.value + 1) % count.value;
    },
  };
};
