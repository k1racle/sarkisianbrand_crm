<script setup lang="ts">
defineProps<{ tool: 'gel' | 'burr' | 'scissors' }>();

const id = useId();
const cup = id + '-cup';
const lid = id + '-lid';
const tip = id + '-tip';
const shaft = id + '-shaft';
const tipOutline = 'M98 220V130Q98 94 120 64Q142 94 142 130V220Z';
const lidGrooves = Array.from({ length: 12 }, (_, index) => 30 + index * 16);
const bitGrooves = Array.from({ length: 19 }, (_, index) => 20 + index * 14);
const shaftGrooves = Array.from({ length: 10 }, (_, index) => 214 + index * 20);
</script>

<template>
  <svg v-if="tool === 'gel'" class="sd-tool-diagram diagram-gel" viewBox="0 0 240 340" aria-hidden="true">
    <defs>
      <clipPath :id="cup"><rect x="30" y="110" width="180" height="200" rx="28" /></clipPath>
      <clipPath :id="lid"><rect x="22" y="58" width="196" height="56" rx="12" /></clipPath>
    </defs>
    <g :clip-path="`url(#${cup})`"><rect class="gel-fill" x="30" y="110" width="180" height="200" fill="#dbb9a1" /></g>
    <rect class="outline" x="30" y="110" width="180" height="200" rx="28" />
    <path class="outline shine" d="M54 150V270" />
    <rect class="gel-film" x="38" y="107" width="164" height="6" rx="3" />
    <g class="gel-lid">
      <rect class="outline dark" x="22" y="58" width="196" height="56" rx="12" />
      <g :clip-path="`url(#${lid})`">
        <g class="gel-grooves"><line v-for="x in lidGrooves" :key="x" :x1="x" y1="64" :x2="x" y2="108" /></g>
      </g>
    </g>
    <g class="gel-label">
      <rect class="outline" x="62" y="190" width="116" height="74" rx="10" />
      <path class="outline" d="M78 214H162" />
      <text x="120" y="238">SARKISIAN</text>
      <text class="gel-label-small" x="120" y="254">GEL</text>
    </g>
  </svg>

  <svg v-else-if="tool === 'burr'" class="sd-tool-diagram" viewBox="0 0 240 420" aria-hidden="true">
    <defs>
      <clipPath :id="tip"><path :d="tipOutline" /></clipPath>
      <clipPath :id="shaft"><rect x="112" y="236" width="16" height="168" /></clipPath>
    </defs>
    <g class="burr-zoom">
      <path class="burr-tip" :d="tipOutline" />
      <g :clip-path="`url(#${tip})`"><g class="burr-grooves"><line v-for="y in bitGrooves" :key="y" x1="86" :y1="y" x2="154" :y2="y + 34" /></g></g>
      <path class="outline" :d="tipOutline" />
      <rect class="outline" x="102" y="220" width="36" height="16" rx="3" />
      <rect class="outline" x="112" y="236" width="16" height="168" rx="4" />
      <g :clip-path="`url(#${shaft})`"><g class="shaft-grooves"><line v-for="y in shaftGrooves" :key="y" x1="110" :y1="y" x2="130" :y2="y + 8" /></g></g>
    </g>
  </svg>

  <svg v-else class="sd-tool-diagram" viewBox="0 0 360 300" aria-hidden="true">
    <g v-for="side in ['left', 'right']" :key="side" class="scissors-half" :class="`scissors-${side}`">
      <g :transform="side === 'right' ? 'matrix(-1 0 0 1 360 0)' : undefined">
        <path class="outline dark" d="M176 156L300 34L310 44L192 168Z" />
        <path class="outline" d="M178 160L124 206" />
        <circle class="outline dark" cx="98" cy="232" r="34" />
        <circle class="outline" cx="98" cy="232" r="21" />
      </g>
    </g>
    <circle class="scissors-joint" cx="180" cy="161" r="7" />
  </svg>
</template>

<style scoped>
.sd-tool-diagram { width: min(62%, 300px); height: auto; overflow: visible; color: #f7f4ee; }
.diagram-gel { width: min(42%, 210px); }
.sd-tool-diagram * { vector-effect: non-scaling-stroke; }
.outline { fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.dark { fill: #3e3f41; }
.shine { opacity: .4; }
.gel-fill { animation: sd-diagram-fill 4.8s cubic-bezier(.3,.7,.3,1) both; }
.gel-film { fill: currentColor; transform-box: fill-box; transform-origin: center; animation: sd-diagram-film 4.8s both; }
.gel-lid { animation: sd-diagram-lid 4.8s cubic-bezier(.5,0,.2,1) both; }
.gel-grooves { animation: sd-diagram-grooves 4.8s linear both; }
.gel-grooves line, .burr-grooves line, .shaft-grooves line { stroke: currentColor; stroke-width: 1.1; opacity: .6; }
.gel-label { animation: sd-diagram-label 4.8s both; }
.gel-label text { fill: currentColor; font: 500 9px var(--brand-font-body); letter-spacing: .3em; text-anchor: middle; }
.gel-label .gel-label-small { font-size: 7px; }
@keyframes sd-diagram-fill { 0%, 6% { transform: translateY(200px); } 38%, 100% { transform: none; } }
@keyframes sd-diagram-film { 0%, 40% { opacity: 0; transform: scaleX(.2); } 48%, 100% { opacity: 1; transform: none; } }
@keyframes sd-diagram-lid { 0%, 48% { transform: translateY(-170px); } 66%, 100% { transform: none; } }
@keyframes sd-diagram-grooves { 0%, 50%, 58%, 66%, 100% { transform: none; } 54%, 62% { transform: translateX(16px); } }
@keyframes sd-diagram-label { 0%, 70% { opacity: 0; } 82%, 100% { opacity: 1; } }
.burr-tip { fill: #f7f4ee15; }
.burr-grooves { animation: sd-diagram-grooves-y .55s linear 9; --groove-step: 14px; }
.shaft-grooves { animation: sd-diagram-grooves-y .8s linear 6; --groove-step: 20px; }
.burr-zoom { transform-box: view-box; transform-origin: 120px 150px; animation: sd-diagram-burr-zoom 4.8s both; }
@keyframes sd-diagram-grooves-y { to { transform: translateY(var(--groove-step)); } }
@keyframes sd-diagram-burr-zoom { 0%, 25% { transform: none; } 60%, 100% { transform: scale(1.5) rotate(-4deg) translateY(20px); } }
.scissors-half { transform-box: view-box; transform-origin: 180px 150px; animation: sd-diagram-scissors 4.8s cubic-bezier(.5,0,.2,1) both; }
.scissors-left { --scissor-in: -150px; --scissor-angle: -18deg; --scissor-pivot: -10deg; }
.scissors-right { --scissor-in: 150px; --scissor-angle: 18deg; --scissor-pivot: 10deg; }
.scissors-joint { fill: currentColor; transform-box: fill-box; transform-origin: center; animation: sd-diagram-joint 4.8s both; }
@keyframes sd-diagram-scissors {
  0%, 4% { transform: translate(var(--scissor-in), 70px) rotate(var(--scissor-angle)); opacity: 0; }
  12% { opacity: 1; }
  36%, 56%, 72%, 100% { transform: none; opacity: 1; }
  48%, 64% { transform: rotate(var(--scissor-pivot)); }
}
@keyframes sd-diagram-joint { 0%, 38% { opacity: 0; transform: scale(0); } 46%, 100% { opacity: 1; transform: none; } }
@media (max-width: 900px) { .sd-tool-diagram { max-height: 280px; } }
@media (prefers-reduced-motion: reduce) { .sd-tool-diagram * { animation-duration: .01s; animation-iteration-count: 1; } }
</style>
