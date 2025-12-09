let cartCountElement = document.getElementById('cart-count');

const API_BASE = 'http://localhost:8080';  // Ganti sesuai host backend-mu

async function updateCartCount() {
  const cart = await fetchCart();
  cartCountElement.textContent = cart.reduce((sum, i) => sum + i.qty, 0);
}

async function fetchCart() {
  try {
    const res = await fetch(`${API_BASE}/api/cart`);
    if (res.ok) {
      const data = await res.json();
      return data || [];
    }
    console.error('Fetch cart gagal:', res.status);
  } catch (e) {
    console.error('Fetch cart error:', e);
  }
  return [];
}

async function addToCart(name, price) {
  try {
    const res = await fetch(`${API_BASE}/api/cart/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, price: parseFloat(price) })
    });
    if (res.ok) {
      await updateCartCount();
    } else {
      console.error('Add to cart gagal:', res.status);
      alert('Gagal tambah ke cart');
    }
  } catch (e) {
    console.error('Add to cart error:', e);
    alert('Kesalahan saat menghubungi server');
  }
}

async function removeFromCart(name, price) {
  try {
    const res = await fetch(`${API_BASE}/api/cart/remove`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, price: parseFloat(price) })
    });
    if (res.ok) {
      await updateCartCount();
      renderCart();
    } else {
      const errText = await res.text();
      console.error('Remove error:', errText);
      alert('Gagal hapus dari cart');
    }
  } catch (err) {
    console.error('Remove fetch error:', err);
    alert('Gagal hapus dari cart');
  }
}

// Binding tombol add-to-cart
document.querySelectorAll('.add-to-cart').forEach(button => {
  button.addEventListener('click', () => {
    const name = button.dataset.name;
    const price = button.dataset.price;
    addToCart(name, price);
  });
});

async function renderCart() {
  const cartItemsContainer = document.getElementById('cart-items');
  const cartTotalElement = document.getElementById('cart-total');
  const cart = await fetchCart();

  cartItemsContainer.innerHTML = '';
  if (cart.length === 0) {
    cartItemsContainer.innerHTML = '<tr><td colspan="5" class="text-center">Cart is empty</td></tr>';
    cartTotalElement.textContent = '$0.00';
    return;
  }

  let total = 0;
  cart.forEach(item => {
    const subtotal = item.price * item.qty;
    total += subtotal;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${item.name}</td>
      <td>Rp${item.price.toFixed(2)}</td>
      <td>
        <input type="number" class="form-control form-control-sm qty-input" 
              value="${item.qty}" min="1" 
              data-name="${item.name}" data-price="${item.price}">
      </td>
      <td>Rp${subtotal.toFixed(2)}</td>
      <td>
        <button class="btn btn-sm btn-primary btn-update" 
                data-name="${item.name}" data-price="${item.price}">Update</button>
        <button class="btn btn-sm btn-danger btn-remove" 
                data-name="${item.name}" data-price="${item.price}">&times;</button>
      </td>
    `;
    cartItemsContainer.appendChild(tr);
  });

  cartTotalElement.textContent = `Rp${total.toFixed(2)}`;

  // Tambahkan event listener setelah cart dirender ulang
  document.querySelectorAll('.btn-update').forEach(btn => {
    btn.addEventListener('click', () => {
      const name = btn.dataset.name;
      const price = btn.dataset.price;
      const input = btn.closest('tr').querySelector('.qty-input');
      const qty = parseInt(input.value);
      if (isNaN(qty) || qty < 1) {
        alert('Qty harus minimal 1');
        return;
      }
      updateCartQty(name, price, qty);
    });
  });

  document.querySelectorAll('.btn-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      removeFromCart(btn.dataset.name, btn.dataset.price);
    });
  });
}

async function updateCartQty(name, price, qty) {
  try {
    const res = await fetch(`${API_BASE}/api/cart/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, price: parseFloat(price), qty })
    });
    if (res.ok) {
      await updateCartCount();
      renderCart();
    } else {
      const errText = await res.text();
      console.error('Update qty error:', errText);
      alert('Gagal update jumlah barang');
    }
  } catch (err) {
    console.error('Fetch error update qty:', err);
    alert('Gagal update jumlah barang');
  }
}

document.getElementById('cartModal').addEventListener('show.bs.modal', renderCart);
window.addEventListener('DOMContentLoaded', updateCartCount);

document.getElementById('checkout-btn').addEventListener('click', async () => {
  const cart = await fetchCart();
  if (cart.length === 0) {
    alert('Cart kosong, tidak bisa checkout!');
    return;
  }

  // Disable tombol checkout agar gak bisa diklik lagi
  document.getElementById('checkout-btn').disabled = true;

  // Ganti tampilan modal: sembunyikan cart content, tampilkan pesan sukses
  document.getElementById('cart-content').style.display = 'none';
  document.getElementById('checkout-success').style.display = 'block';

  // Simpan invoice data untuk nanti dipakai tombol download
  window.invoiceData = cart;
});

document.getElementById('checkout-btn').addEventListener('click', async () => {
  const cart = await fetchCart();
  if (cart.length === 0) {
    alert('Cart kosong, tidak bisa checkout!');
    return;
  }

  // Generate invoice PDF sekaligus buat file tapi tunda save dulu
  const invoicePdf = createInvoicePdf(cart);

  // Ganti isi modal dengan pesan sukses dan tombol download
  const modalBody = document.querySelector('#cartModal .modal-body');
  modalBody.innerHTML = `
    <div class="text-center">
      <svg class="checkmark" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 52" style="width:80px; height:80px; margin:auto;">
        <circle class="checkmark__circle" cx="26" cy="26" r="25" fill="none" stroke="#4BB543" stroke-width="2"/>
        <path class="checkmark__check" fill="none" stroke="#4BB543" stroke-width="4" d="M14 27l7 7 16-16"/>
      </svg>
      <h5 class="mt-3">Pesanan berhasil di checkout!</h5>
      <button id="download-invoice-btn" class="btn btn-success mt-3">Download Invoice</button>
    </div>
  `;


  // Event listener tombol download invoice
  document.getElementById('download-invoice-btn').addEventListener('click', () => {
    invoicePdf.save('invoice.pdf');
  });

  // Kosongkan cart via backend dan update UI
  await clearCart();
  await updateCartCount();
});

const cartModal = document.getElementById('cartModal');

cartModal.addEventListener('hidden.bs.modal', () => {
  const modalBody = cartModal.querySelector('.modal-body');
  modalBody.innerHTML = `
    <table class="table">
      <thead>
        <tr>
          <th>Produk</th>
          <th>Harga</th>
          <th>Jumlah(Kg)</th>
          <th>Subtotal</th>
          <th>Aksi</th>
        </tr>
      </thead>
      <tbody id="cart-items"></tbody>
    </table>
    <div class="text-end fw-bold">Total: <span id="cart-total">$0.00</span></div>
  `;

  // Render ulang cart agar isi modal jadi sesuai data
  renderCart();
});


function createInvoicePdf(cart) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  doc.setFontSize(16);
  doc.text('Invoice Checkout', 14, 20);

  doc.setFontSize(12);
  let y = 30;
  let total = 0;

  doc.text('Produk', 14, y);
  doc.text('Jumlah(Kg)', 90, y);
  doc.text('Harga', 120, y);
  doc.text('Subtotal', 160, y);
  y += 10;

  cart.forEach(item => {
    const subtotal = item.price * item.qty;
    total += subtotal;
    doc.text(item.name, 14, y);
    doc.text(String(item.qty), 90, y);
    doc.text(`Rp${item.price.toFixed(2)}`, 120, y);
    doc.text(`Rp${subtotal.toFixed(2)}`, 160, y);
    y += 10;
  });

  y += 10;
  doc.setFontSize(14);
  doc.text(`Total: Rp${total.toFixed(2)}`, 14, y);

  return doc;
}

// Fungsi untuk clear cart backend (sesuaikan endpoint)
async function clearCart() {
  try {
    const res = await fetch(`${API_BASE}/api/cart/clear`, {
      method: 'POST'
    });
    if (!res.ok) {
      console.error('Clear cart gagal:', await res.text());
      alert('Gagal kosongkan cart setelah checkout');
    }
  } catch (e) {
    console.error('Error clear cart:', e);
    alert('Kesalahan saat mengosongkan cart');
  }
}


