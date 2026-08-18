<script setup lang="ts">
import type { HistoryPage } from "../../shared/types";

const page = ref(1);
const pageSize = 10;

const { data, pending, error, refresh } = await useFetch<HistoryPage>(
  "/api/plannings",
  { query: { page, pageSize }, watch: [page] }
);

const totalPages = computed(() =>
  data.value ? Math.max(1, Math.ceil(data.value.total / pageSize)) : 1
);
</script>

<template>
  <section>
    <h1>History</h1>

    <!-- STATE: loading -->
    <p v-if="pending" class="muted">Memuat…</p>

    <!-- STATE: error -->
    <div v-else-if="error" class="card" style="border-color:var(--err)">
      <span class="state-err">Gagal memuat history.</span>
      <p><button @click="() => refresh()">Coba lagi</button></p>
    </div>

    <!-- STATE: empty -->
    <div v-else-if="!data || data.items.length === 0" class="card">
      <p class="muted">Belum ada transaksi. Buat rencana di halaman Proses.</p>
    </div>

    <!-- STATE: success -->
    <template v-else>
      <table>
        <thead>
          <tr>
            <th>RequestCode</th>
            <th>Waktu</th>
            <th>Slot aktif</th>
            <th>Total awal</th>
            <th>Total hasil</th>
            <th>Status</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="it in data.items" :key="it.planningId">
            <td>{{ it.requestCode }}</td>
            <td>{{ new Date(it.createdAt).toLocaleString() }}</td>
            <td>{{ it.activeSlots }}</td>
            <td>{{ it.originalTotal }}</td>
            <td>{{ it.balancedTotal }}</td>
            <td>{{ it.status }}</td>
            <td><NuxtLink :to="`/plannings/${it.planningId}`">detail</NuxtLink></td>
          </tr>
        </tbody>
      </table>

      <div style="display:flex;gap:1rem;align-items:center;margin-top:1rem">
        <button :disabled="page <= 1" @click="page--">← Sebelumnya</button>
        <span class="muted">Halaman {{ page }} / {{ totalPages }}</span>
        <button :disabled="page >= totalPages" @click="page++">Berikutnya →</button>
      </div>
    </template>
  </section>
</template>
