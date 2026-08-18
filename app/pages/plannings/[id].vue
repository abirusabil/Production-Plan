<script setup lang="ts">
import type { PlanningDetailDto } from "../../../shared/types";

const route = useRoute();
const { data, pending, error } = await useFetch<PlanningDetailDto>(
  () => `/api/plannings/${route.params.id}`
);
</script>

<template>
  <section>
    <p><NuxtLink to="/history">← History</NuxtLink></p>

    <p v-if="pending" class="muted">Memuat…</p>

    <div v-else-if="error" class="card" style="border-color:var(--err)">
      <span class="state-err">Planning tidak ditemukan.</span>
    </div>

    <template v-else-if="data">
      <h1>Planning #{{ data.planningId }}</h1>
      <p class="muted">
        {{ data.requestCode }} • {{ data.candidateToken }} •
        {{ new Date(data.createdAt).toLocaleString() }} • Status: {{ data.status }}
      </p>

      <table>
        <thead>
          <tr>
            <th>Slot</th>
            <th>Rencana awal</th>
            <th>Hasil seimbang</th>
            <th>Aktif</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in data.slots" :key="s.slotOrder">
            <td>{{ s.slotName }}</td>
            <td>{{ s.originalQuantity }}</td>
            <td>{{ s.balancedQuantity }}</td>
            <td>{{ s.isActive ? "ya" : "tidak" }}</td>
          </tr>
          <tr>
            <td><strong>Total</strong></td>
            <td><strong>{{ data.originalTotal }}</strong></td>
            <td><strong>{{ data.balancedTotal }}</strong></td>
            <td></td>
          </tr>
        </tbody>
      </table>

      <p
        :class="data.originalTotal === data.balancedTotal ? 'state-ok' : 'state-err'"
        style="margin-top:0.75rem"
      >
        Total awal {{ data.originalTotal }} = total hasil {{ data.balancedTotal }}:
        {{ data.originalTotal === data.balancedTotal ? "valid ✓" : "TIDAK valid ✗" }}
      </p>
    </template>
  </section>
</template>
