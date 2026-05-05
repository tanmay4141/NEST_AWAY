const propertyGrid = document.querySelector("#propertyGrid");
const propertySelect = document.querySelector("#propertySelect");
const searchForm = document.querySelector("#searchForm");
const bookingForm = document.querySelector("#bookingForm");
const bookingMessage = document.querySelector("#bookingMessage");
const hostForm = document.querySelector("#hostForm");
const hostMessage = document.querySelector("#hostMessage");
const lookupForm = document.querySelector("#lookupForm");
const bookingList = document.querySelector("#bookingList");
const refreshProperties = document.querySelector("#refreshProperties");
const cardTemplate = document.querySelector("#propertyCardTemplate");

let properties = [];
let lastLookupEmail = "";

const fallbackImages = [
  "https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=80"
];

function money(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(value);
}

function formToJson(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function setMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle("error", isError);
}

function renderProperties() {
  propertyGrid.innerHTML = "";
  propertySelect.innerHTML = "";

  if (!properties.length) {
    propertyGrid.innerHTML = '<p class="empty-state">No properties match your search yet.</p>';
    propertySelect.innerHTML = '<option value="">No properties available</option>';
    return;
  }

  properties.forEach((property, index) => {
    const card = cardTemplate.content.cloneNode(true);
    const image = card.querySelector("img");
    const title = card.querySelector("h3");
    const price = card.querySelector("strong");
    const location = card.querySelector(".location");
    const description = card.querySelector(".description");
    const facts = card.querySelector(".property-facts");
    const chooseButton = card.querySelector(".choose-btn");

    image.src = property.image_url || fallbackImages[index % fallbackImages.length];
    image.alt = property.title;
    title.textContent = property.title;
    price.textContent = `${money(property.price_per_night)}/night`;
    location.textContent = `${property.city}, ${property.state}, ${property.country}`;
    description.textContent = property.description || "A comfortable stay with clear pricing and easy booking.";
    facts.innerHTML = `
      <span>${property.max_guests} guests</span>
      <span>${property.bedrooms} bed</span>
      <span>${property.bathrooms} bath</span>
      <span>${money(property.cleaning_fee)} cleaning</span>
    `;

    chooseButton.addEventListener("click", () => {
      propertySelect.value = property.id;
      bookingForm.scrollIntoView({ behavior: "smooth", block: "center" });
    });

    propertyGrid.appendChild(card);

    const option = document.createElement("option");
    option.value = property.id;
    option.textContent = `${property.title} - ${money(property.price_per_night)}/night`;
    propertySelect.appendChild(option);
  });
}

async function loadProperties(params = {}) {
  const url = new URL("/api/properties", window.location.origin);
  Object.entries(params).forEach(([key, value]) => {
    if (value) url.searchParams.set(key, value);
  });

  propertyGrid.innerHTML = '<p class="empty-state">Loading properties...</p>';

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Could not load properties");
    properties = await response.json();
    renderProperties();
  } catch (error) {
    propertyGrid.innerHTML = `<p class="empty-state">${error.message}. Check the server and database connection.</p>`;
  }
}

function bookingMarkup(booking) {
  return `
    <article class="booking-item">
      <strong>${booking.title}</strong>
      <div class="booking-meta">
        <span>${booking.city}, ${booking.state}</span>
        <span>${new Date(booking.check_in).toLocaleDateString()} to ${new Date(booking.check_out).toLocaleDateString()}</span>
        <span>${booking.guests} guests</span>
        <span>${money(booking.total_price)}</span>
        <span>${booking.status}</span>
      </div>
      ${
        booking.status === "confirmed"
          ? `<button type="button" class="secondary-btn" data-cancel="${booking.id}">Cancel booking</button>`
          : ""
      }
    </article>
  `;
}

async function loadBookings(email) {
  lastLookupEmail = email;
  bookingList.innerHTML = '<p class="empty-state">Loading bookings...</p>';

  try {
    const response = await fetch(`/api/bookings?email=${encodeURIComponent(email)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Could not load bookings");

    bookingList.innerHTML = data.length
      ? data.map(bookingMarkup).join("")
      : '<p class="empty-state">No bookings found for this email.</p>';
  } catch (error) {
    bookingList.innerHTML = `<p class="empty-state">${error.message}</p>`;
  }
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  loadProperties(formToJson(searchForm));
});

refreshProperties.addEventListener("click", () => {
  searchForm.reset();
  loadProperties();
});

bookingForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage(bookingMessage, "Confirming booking...");

  try {
    const response = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formToJson(bookingForm))
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Booking failed");

    setMessage(bookingMessage, `${data.message}. Total: ${money(data.totalPrice)} for ${data.nights} night(s).`);
    bookingForm.reset();
  } catch (error) {
    setMessage(bookingMessage, error.message, true);
  }
});

hostForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage(hostMessage, "Publishing property...");

  try {
    const response = await fetch("/api/properties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formToJson(hostForm))
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Could not publish property");

    setMessage(hostMessage, data.message);
    hostForm.reset();
    await loadProperties();
  } catch (error) {
    setMessage(hostMessage, error.message, true);
  }
});

lookupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  loadBookings(formToJson(lookupForm).email);
});

bookingList.addEventListener("click", async (event) => {
  const bookingId = event.target.dataset.cancel;
  if (!bookingId) return;

  try {
    const response = await fetch(`/api/bookings/${bookingId}/cancel`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: lastLookupEmail })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Could not cancel booking");
    await loadBookings(lastLookupEmail);
  } catch (error) {
    bookingList.insertAdjacentHTML("afterbegin", `<p class="empty-state">${error.message}</p>`);
  }
});

loadProperties();
