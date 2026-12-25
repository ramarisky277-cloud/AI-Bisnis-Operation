// fitur-setup — script.js
// Hanya interaksi UI statis, belum ada koneksi ke backend/AI.

document.addEventListener('DOMContentLoaded', function () {

  // ── Pilih kartu opsi Business Data ──────────────────────────
  const optionCards = document.querySelectorAll('.option-card');

  optionCards.forEach(function (card) {
    card.addEventListener('click', function () {
      // Hapus state aktif semua kartu
      optionCards.forEach(function (c) {
        c.classList.remove('is-active');
        const radio = c.querySelector('.radio-btn');
        const dot   = c.querySelector('.radio-dot');
        if (radio) radio.classList.remove('is-selected');
        if (dot)   dot.remove();
      });

      // Aktifkan kartu yang diklik
      card.classList.add('is-active');
      const radio = card.querySelector('.radio-btn');
      if (radio) {
        radio.classList.add('is-selected');
        if (!radio.querySelector('.radio-dot')) {
          const dot = document.createElement('div');
          dot.className = 'radio-dot';
          radio.appendChild(dot);
        }
      }
    });
  });

});
