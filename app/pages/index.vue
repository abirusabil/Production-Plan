<script setup lang="ts">
import { SLOT_NAMES, SLOT_COUNT } from "../../shared/variant";
import type { PlanningDetailDto } from "../../shared/types";

const quantities = ref<(number | null)[]>(Array(SLOT_COUNT).fill(0));
const requestCode = ref<string>("");

const loading = ref(false);
const result = ref<PlanningDetailDto | null>(null);
const fieldErrors = ref<{ field: string; message: string }[]>([]);
const errorMsg = ref<string>("");

function newRequestCode() {
  // RequestCode unik per pengiriman (bisa juga diketik manual).
  requestCode.value =
    "VEH-" + Date.now().toString(36).toUpperCase() +
    "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
}
newRequestCode();

async function submit() {
  loading.value = true;
  result.value = null;
  fieldErrors.value = [];
  errorMsg.value = "";
  try {
    const data = await $fetch<PlanningDetailDto>("/api/plannings", {
      method: "POST",
      body: {
        requestCode: requestCode.value,
        quantities: quantities.value.map((q) => (q === null ? NaN : q)),
      },
    });
    result.value = data;
  } catch (e: any) {
    const payload = e?.data?.data ?? e?.data;
    if (payload?.errors) {
      fieldErrors.value = payload.errors;
    } else {
      errorMsg.value = e?.statusMessage || e?.message || "Terjadi kesalahan.";
    }
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <section>
    <h1>Proses Rencana Produksi</h1>
    <p class="muted">
      Masukkan rencana awal untuk {{ SLOT_COUNT }} slot. Sistem menyeimbangkan
      tanpa mengubah total; slot bernilai 0 tetap 0.
    </p>

    <div class="card">
      <label>
        RequestCode
        <input v-model="requestCode" type="text" style="width: 16rem" />
        <button type="button" style="background:#6b7280" @click="newRequestCode">
          Baru
        </button>
      </label>

      <table style="margin-top: 1rem">
        <thead>
          <tr>
            <th>Slot</th>
            <th v-for="(name, i) in SLOT_NAMES" :key="i">{{ name }}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Rencana awal</td>
            <td v-for="(_, i) in SLOT_NAMES" :key="i">
              <input v-model.number="quantities[i]" type="number" min="0" />
            </td>
          </tr>
        </tbody>
      </table>

      <p style="margin-top: 1rem">
        <button :disabled="loading" @click="submit">
          {{ loading ? "Memproses…" : "Proses & Simpan" }}
        </button>
      </p>
    </div>

    <!-- STATE: error validasi -->
    <div v-if="fieldErrors.length" class="card" style="margin-top:1rem;border-color:var(--err)">
      <strong class="state-err">Validasi gagal</strong>
      <ul>
        <li v-for="(fe, i) in fieldErrors" :key="i">
          <code>{{ fe.field }}</code> — {{ fe.message }}
        </li>
      </ul>
    </div>

    <!-- STATE: error umum -->
    <div v-else-if="errorMsg" class="card" style="margin-top:1rem;border-color:var(--err)">
      <span class="state-err">{{ errorMsg }}</span>
    </div>

    <!-- STATE: sukses -->
    <div v-else-if="result" class="card" style="margin-top:1rem">
      <strong class="state-ok">
        {{ result.idempotentReplay ? "RequestCode sudah ada (replay)" : "Berhasil diproses" }}
      </strong>
      <p class="muted">
        PlanningId #{{ result.planningId }} • {{ result.requestCode }} •
        {{ new Date(result.createdAt).toLocaleString() }}
      </p>
      <table>
        <thead>
          <tr>
            <th>Slot</th>
            <th v-for="s in result.slots" :key="s.slotOrder">{{ s.slotName }}</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Rencana awal</td>
            <td v-for="s in result.slots" :key="s.slotOrder">{{ s.originalQuantity }}</td>
            <td>{{ result.originalTotal }}</td>
          </tr>
          <tr>
            <td>Hasil seimbang</td>
            <td v-for="s in result.slots" :key="s.slotOrder">{{ s.balancedQuantity }}</td>
            <td>{{ result.balancedTotal }}</td>
          </tr>
        </tbody>
      </table>
      <p style="margin-top:0.75rem">
        <NuxtLink :to="`/plannings/${result.planningId}`">Lihat detail →</NuxtLink>
      </p>
    </div>
  </section>
</template>
