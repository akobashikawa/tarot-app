// Panel de descripción contextual (SPEC 17/46): una sola plantilla para la
// carta y la posición. El asunto solo cambia el texto del `aria-label`; la
// clase de variante mantiene los ganchos de CSS (`.card-description` y
// `.position-description`). La plantilla vive en la isla `x-template` de
// index.html.

export const DescriptionPanel = {
  name: 'DescriptionPanel',
  props: {
    subject: { type: String, required: true },        // «la carta» | «la posición»
    variantClass: { type: String, required: true },   // clase del panel
    title: { type: String, default: '' },
    text: { type: String, default: '' },
    currentLabel: { type: String, default: '' },
    previousLabel: { type: String, default: '' },
    nextLabel: { type: String, default: '' },
    canCycle: { type: Boolean, default: false },
    aboveDebug: { type: Boolean, default: false },
  },
  emits: ['previous', 'next'],
  template: '#description-panel-template',
};
