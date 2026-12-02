"use client";

import { useEffect, useMemo, useState } from "react";
import { getAvailableMeals, generateOrderNumber } from "@/lib/meals";
import { createOrder } from "@/lib/orders";
import {
  CartItem,
  DELIVERY_FEE,
  DELIVERY_ZONE,
  Meal,
  WEEKLY_PACKS,
} from "@/lib/types";
import clsx from "clsx";

type Step = "home" | "menu" | "cart" | "delivery";

export default function Home() {
  const [meals, setMeals] = useState<Meal[]>([]);
  const [loadingMeals, setLoadingMeals] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [step, setStep] = useState<Step>("home");
  const [packId, setPackId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [specialMode, setSpecialMode] = useState(false);
  const [specialRequest, setSpecialRequest] = useState("");
  const [specialPrice, setSpecialPrice] = useState("");

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    city: "Charlotte",
    zip: "",
    notes: "",
    deliveryDate: "",
  });

  useEffect(() => {
    (async () => {
      setLoadingMeals(true);
      try {
        setMeals(await getAvailableMeals());
      } catch (e) {
        console.error(e);
      }
      setLoadingMeals(false);
    })();
  }, []);

  const selectedPack = WEEKLY_PACKS.find((p) => p.id === packId);
  const maxMeals = selectedPack && selectedPack.meals > 0 ? selectedPack.meals : 99;
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const subtotal = useMemo(
    () => cart.reduce((s, i) => s + i.price * i.qty, 0),
    [cart]
  );
  const total = subtotal + (cart.length > 0 || specialMode ? DELIVERY_FEE : 0);

  const addToCart = (meal: Meal) => {
    if (!meal.id || meal.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.mealId === meal.id);
      const currentQty = existing?.qty || 0;
      if (cartCount - currentQty + currentQty + 1 > maxMeals && maxMeals < 99) {
        return prev;
      }
      if (existing) {
        if (existing.qty >= meal.stock) return prev;
        return prev.map((i) =>
          i.mealId === meal.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [
        ...prev,
        {
          mealId: meal.id!,
          name: meal.name,
          price: meal.price,
          qty: 1,
          imageUrl: meal.imageUrl,
        },
      ];
    });
  };

  const updateQty = (mealId: string, qty: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.mealId === mealId ? { ...i, qty } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const startPack = (id: string) => {
    setPackId(id);
    setSpecialMode(id === "custom" ? false : false);
    setCart([]);
    if (id === "custom") {
      setStep("menu");
    } else {
      setStep("menu");
    }
  };

  const canCheckout = () => {
    if (specialMode) return specialRequest.trim().length > 5;
    if (selectedPack && selectedPack.meals > 0) return cartCount >= 1;
    return cart.length > 0;
  };

  const canSubmitDelivery = () =>
    form.name.trim().length > 1 &&
    form.email.includes("@") &&
    form.phone.length >= 7 &&
    form.address.trim().length > 3 &&
    form.zip.length >= 5 &&
    !!form.deliveryDate;

  const handleCheckout = async () => {
    if (!canSubmitDelivery()) return;
    setLoading(true);
    setError("");
    try {
      const orderNumber = generateOrderNumber();
      const isSpecial = specialMode;
      const items: CartItem[] = isSpecial
        ? [
            {
              mealId: "special",
              name: "Pedido personalizado",
              price: Number(specialPrice) || 0,
              qty: 1,
            },
          ]
        : cart;

      const orderSubtotal = isSpecial ? Number(specialPrice) || 0 : subtotal;
      const orderTotal = orderSubtotal + DELIVERY_FEE;

      const orderId = await createOrder({
        orderNumber,
        createdAt: Date.now(),
        status: "pending",
        type: isSpecial ? "special" : selectedPack?.meals ? "pack" : "menu",
        packLabel: selectedPack?.label,
        customer: {
          name: form.name,
          email: form.email,
          phone: form.phone,
          address: form.address,
          city: form.city || "Charlotte",
          zip: form.zip,
          notes: form.notes,
        },
        items,
        specialRequest: isSpecial ? specialRequest : undefined,
        deliveryDate: form.deliveryDate,
        pricing: {
          subtotal: orderSubtotal,
          deliveryFee: DELIVERY_FEE,
          total: orderTotal,
        },
      });

      sessionStorage.setItem(
        "last_order",
        JSON.stringify({
          orderId,
          orderNumber,
          total: orderTotal,
          items,
          specialRequest: isSpecial ? specialRequest : undefined,
          customer: form,
        })
      );

      if (isSpecial && (!specialPrice || Number(specialPrice) <= 0)) {
        window.location.href = `/success?order_id=${orderId}&special=1`;
        return;
      }

      const res = await fetch("/api/create-checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email,
          name: form.name,
          planLabel: isSpecial
            ? "Pedido personalizado"
            : selectedPack?.label || `Sabor Meals (${cartCount} platos)`,
          total: orderTotal,
          orderId,
          orderNumber,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Error al crear pago");
      if (json.url) window.location.href = json.url;
      else throw new Error("No se recibio URL de Stripe");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error inesperado");
      setLoading(false);
    }
  };

  /* ========== HOME / LANDING (estilo Elgozi) ========== */
  if (step === "home") {
    return (
      <div className="min-h-screen bg-[#f7f4ef] text-gray-900">
        <header className="absolute top-0 left-0 right-0 z-20">
          <div className="max-w-6xl mx-auto px-4 py-5 flex items-center justify-between">
            <div className="flex items-center gap-2 text-white">
              <div className="w-10 h-10 rounded-full bg-brand-600 flex items-center justify-center font-bold text-lg shadow">
                S
              </div>
              <span className="font-semibold tracking-tight text-lg drop-shadow">
                Sabor Meals
              </span>
            </div>
            <nav className="flex items-center gap-5 text-sm text-white/95">
              <a href="#proceso" className="hover:underline hidden sm:inline">
                Como funciona
              </a>
              <a href="#planes" className="hover:underline hidden sm:inline">
                Planes
              </a>
              <a href="#menu" className="hover:underline hidden sm:inline">
                Menu
              </a>
              <a href="/seguimiento" className="hover:underline">
                Seguir pedido
              </a>
            </nav>
          </div>
        </header>

        {/* HERO */}
        <section className="relative min-h-[88vh] flex items-center">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage:
                "linear-gradient(rgba(20,20,20,0.5), rgba(20,20,20,0.62)), url('https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=1600&q=80')",
            }}
          />
          <div className="relative max-w-6xl mx-auto px-4 py-28 text-white">
            <p className="uppercase tracking-[0.25em] text-xs sm:text-sm text-white/75 mb-4">
              Meal prep semanal · Charlotte NC
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl leading-[1.1] max-w-2xl mb-5">
              Comida rica.
              <br />
              Semana resuelta.
            </h1>
            <p className="text-lg text-white/85 max-w-xl mb-8 leading-relaxed">
              Comidas tradicionales, saludables y personalizadas — preparadas frescas
              para llevar. Elige tu plan semanal o pide a tu gusto.
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href="#planes"
                className="px-7 py-3.5 bg-brand-600 hover:bg-brand-700 rounded-md font-medium transition shadow-lg"
              >
                Pedir mi meal prep
              </a>
              <a
                href="#menu"
                className="px-7 py-3.5 bg-white/10 hover:bg-white/20 border border-white/40 rounded-md font-medium transition"
              >
                Ver menu de la semana
              </a>
            </div>
          </div>
        </section>

        {/* VALUE */}
        <section className="max-w-6xl mx-auto px-4 py-20 grid md:grid-cols-2 gap-12 items-center">
          <div>
            <h2 className="font-serif text-3xl md:text-4xl mb-4 leading-tight">
              Tu semana esta ocupada.
              <br />
              Tus comidas, listas.
            </h2>
            <p className="text-gray-600 leading-relaxed mb-6">
              Sin tiempo de cocinar o simplemente no quieres? Disfruta comida casera
              con sabor de verdad: tradicional, saludable y hecha con cuidado. Tu
              eliges del menu de la semana o pides algo personalizado. Solo calienta,
              come y sigue tu dia.
            </p>
            <a
              href="#menu"
              className="inline-block px-6 py-3 bg-brand-600 text-white rounded-md font-medium hover:bg-brand-700"
            >
              Explorar menu de esta semana
            </a>
          </div>
          <div className="rounded-2xl overflow-hidden shadow-lg aspect-[4/3] bg-gray-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=900&q=80"
              alt="Meal prep listo"
              className="w-full h-full object-cover"
            />
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="proceso" className="bg-[#f0ebe3] py-20">
          <div className="max-w-6xl mx-auto px-4">
            <p className="text-center text-xs uppercase tracking-[0.2em] text-brand-700 mb-2">
              El proceso
            </p>
            <h2 className="text-center font-serif text-3xl md:text-4xl mb-14">
              Como funciona
            </h2>
            <div className="grid md:grid-cols-3 gap-8">
              {[
                {
                  n: "01",
                  t: "Elige tu plan y platos",
                  d: "Escoge 5 o 10 comidas del menu de la semana, o arma un pedido personalizado a tu gusto.",
                },
                {
                  n: "02",
                  t: "Cocina fresca",
                  d: "Preparacion casera con sabor tradicional y opciones saludables. Stock limitado cada semana.",
                },
                {
                  n: "03",
                  t: "Entrega en Charlotte",
                  d: "Recibes en la fecha que programas. Listo para refrigerar, calentar y disfrutar.",
                },
              ].map((s) => (
                <div
                  key={s.n}
                  className="bg-white/80 rounded-2xl p-7 border border-black/5 shadow-sm"
                >
                  <div className="text-brand-600 font-mono text-sm mb-3">{s.n}</div>
                  <h3 className="text-xl font-semibold mb-2">{s.t}</h3>
                  <p className="text-gray-600 text-sm leading-relaxed">{s.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* PLANES SEMANALES */}
        <section id="planes" className="max-w-6xl mx-auto px-4 py-20">
          <p className="text-center text-xs uppercase tracking-[0.2em] text-brand-700 mb-2">
            Planes semanales
          </p>
          <h2 className="text-center font-serif text-3xl md:text-4xl mb-3">
            Elige tu plan
          </h2>
          <p className="text-center text-gray-500 mb-12 max-w-xl mx-auto text-sm">
            Compra unica — sin suscripciones. Luego eliges los platos del menu de la
            semana.
          </p>
          <div className="grid md:grid-cols-3 gap-6">
            {WEEKLY_PACKS.map((p) => (
              <div
                key={p.id}
                className={clsx(
                  "relative rounded-2xl border bg-white p-7 shadow-sm flex flex-col",
                  p.popular
                    ? "border-brand-500 ring-2 ring-brand-500/30"
                    : "border-black/8"
                )}
              >
                {p.popular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 text-xs font-medium bg-brand-600 text-white px-3 py-1 rounded-full">
                    Mas popular
                  </span>
                )}
                <h3 className="text-xl font-semibold mb-1">{p.label}</h3>
                <p className="text-sm text-gray-500 mb-6 flex-1">{p.desc}</p>
                <button
                  onClick={() => startPack(p.id)}
                  className={clsx(
                    "w-full py-3 rounded-lg font-medium transition",
                    p.popular
                      ? "bg-brand-600 text-white hover:bg-brand-700"
                      : "bg-gray-900 text-white hover:bg-gray-800"
                  )}
                >
                  {p.id === "custom" ? "Armar mi pedido" : `Elegir ${p.label}`}
                </button>
              </div>
            ))}
          </div>
          <p className="text-center mt-8">
            <button
              onClick={() => {
                setSpecialMode(true);
                setPackId("custom");
                setStep("delivery");
              }}
              className="text-sm text-brand-700 font-medium underline underline-offset-4"
            >
              Quieres un plato especial o personalizado? Pidelo aqui
            </button>
          </p>
        </section>

        {/* MENU DE LA SEMANA */}
        <section id="menu" className="bg-white border-y border-black/5 py-20">
          <div className="max-w-6xl mx-auto px-4">
            <p className="text-center text-xs uppercase tracking-[0.2em] text-brand-700 mb-2">
              Fresco de la cocina
            </p>
            <h2 className="text-center font-serif text-3xl md:text-4xl mb-3">
              Menu de esta semana
            </h2>
            <p className="text-center text-gray-500 mb-12 text-sm">
              Disponible ahora en Charlotte · Stock limitado
            </p>

            {loadingMeals ? (
              <div className="text-center py-16 text-gray-400">Cargando menu...</div>
            ) : meals.length === 0 ? (
              <div className="text-center py-16 text-gray-500">
                <p className="text-lg mb-2">El menu se actualiza pronto.</p>
                <p className="text-sm mb-6">
                  Mientras tanto puedes solicitar un pedido personalizado.
                </p>
                <button
                  onClick={() => {
                    setSpecialMode(true);
                    setStep("delivery");
                  }}
                  className="px-6 py-3 bg-brand-600 text-white rounded-lg font-medium"
                >
                  Pedido personalizado
                </button>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {meals.map((meal) => (
                  <article
                    key={meal.id}
                    className="group rounded-2xl overflow-hidden border border-black/5 bg-[#f7f4ef] shadow-sm hover:shadow-md transition"
                  >
                    <div className="aspect-[4/3] bg-gray-100 overflow-hidden">
                      {meal.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={meal.imageUrl}
                          alt={meal.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-4xl bg-brand-50">
                          🍽️
                        </div>
                      )}
                    </div>
                    <div className="p-5">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <h3 className="font-semibold text-lg leading-snug">
                          {meal.name}
                        </h3>
                        <span className="font-bold text-brand-700 whitespace-nowrap">
                          ${meal.price.toFixed(2)}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                        {meal.description}
                      </p>
                      <button
                        onClick={() => {
                          if (!packId) setPackId("custom");
                          addToCart(meal);
                          setStep("menu");
                        }}
                        className="w-full py-2.5 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-gray-800"
                      >
                        Agregar
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* CTA FINAL */}
        <section className="max-w-3xl mx-auto px-4 py-20 text-center">
          <h2 className="font-serif text-3xl md:text-4xl mb-4">
            Lista para comer mejor?
          </h2>
          <p className="text-gray-600 mb-8">
            Arma tu plan semanal o pide algo personalizado. Comida rica, semana
            resuelta — en Charlotte, NC.
          </p>
          <a
            href="#planes"
            className="inline-block px-8 py-3.5 bg-brand-600 text-white rounded-md font-medium hover:bg-brand-700"
          >
            Pedir mi meal prep
          </a>
        </section>

        <footer className="border-t border-black/5 py-10 text-center text-sm text-gray-500">
          <p className="font-medium text-gray-700 mb-1">Sabor Meals</p>
          <p>Entrega solo en {DELIVERY_ZONE}</p>
          <p className="mt-2">
            <a href="/seguimiento" className="underline hover:text-brand-700">
              Seguir mi pedido
            </a>
          </p>
        </footer>
      </div>
    );
  }

  /* ========== MENU SELECTION / CART / DELIVERY ========== */
  return (
    <div className="min-h-screen bg-[#f7f4ef] text-gray-900">
      <header className="sticky top-0 z-30 bg-[#f7f4ef]/95 backdrop-blur border-b border-black/5">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <button
            onClick={() => setStep("home")}
            className="flex items-center gap-2"
          >
            <div className="w-9 h-9 rounded-full bg-brand-600 text-white flex items-center justify-center font-bold">
              S
            </div>
            <span className="font-semibold tracking-tight">Sabor Meals</span>
          </button>
          <div className="flex items-center gap-3 text-sm">
            {selectedPack && (
              <span className="hidden sm:inline text-gray-500">
                Plan: <strong className="text-gray-800">{selectedPack.label}</strong>
                {selectedPack.meals > 0 && ` · ${cartCount}/${selectedPack.meals}`}
              </span>
            )}
            <button
              onClick={() => setStep("cart")}
              className="relative px-3 py-1.5 rounded-full bg-brand-600 text-white text-sm font-medium"
            >
              Carrito
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-orange-500 text-white text-xs rounded-full flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {step === "menu" && (
        <main className="max-w-6xl mx-auto px-4 py-10">
          <button
            onClick={() => setStep("home")}
            className="text-sm text-gray-500 hover:text-gray-800 mb-6"
          >
            ← Volver
          </button>
          <h1 className="font-serif text-3xl mb-2">Elige tus platos</h1>
          <p className="text-gray-500 mb-8 text-sm">
            {selectedPack && selectedPack.meals > 0
              ? `Selecciona hasta ${selectedPack.meals} comidas del menu de esta semana.`
              : "Agrega los platos que quieras."}
          </p>
          {loadingMeals ? (
            <p className="text-gray-400">Cargando...</p>
          ) : meals.length === 0 ? (
            <p className="text-gray-500">No hay platos publicados ahora.</p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {meals.map((meal) => {
                const inCart = cart.find((i) => i.mealId === meal.id);
                return (
                  <article
                    key={meal.id}
                    className="rounded-2xl border border-black/5 bg-white overflow-hidden shadow-sm"
                  >
                    <div className="aspect-[4/3] bg-gray-100">
                      {meal.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={meal.imageUrl}
                          alt={meal.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-3xl">
                          🍽️
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <div className="flex justify-between gap-2 mb-1">
                        <h3 className="font-semibold">{meal.name}</h3>
                        <span className="font-bold text-brand-700">
                          ${meal.price.toFixed(2)}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mb-3 line-clamp-2">
                        {meal.description}
                      </p>
                      {inCart ? (
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => updateQty(meal.id!, inCart.qty - 1)}
                              className="w-8 h-8 rounded-full border"
                            >
                              −
                            </button>
                            <span>{inCart.qty}</span>
                            <button
                              onClick={() => addToCart(meal)}
                              className="w-8 h-8 rounded-full border"
                            >
                              +
                            </button>
                          </div>
                          <span className="text-xs text-gray-400">
                            Stock {meal.stock}
                          </span>
                        </div>
                      ) : (
                        <button
                          onClick={() => addToCart(meal)}
                          className="w-full py-2 rounded-lg bg-brand-600 text-white text-sm font-medium hover:bg-brand-700"
                        >
                          Agregar
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          {cartCount > 0 && (
            <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/95 border-t shadow-lg">
              <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
                <span className="text-sm">
                  {cartCount} plato{cartCount !== 1 ? "s" : ""} · $
                  {subtotal.toFixed(2)}
                </span>
                <button
                  onClick={() => setStep("cart")}
                  className="px-6 py-3 bg-brand-600 text-white rounded-lg font-medium"
                >
                  Ver carrito
                </button>
              </div>
            </div>
          )}
        </main>
      )}

      {step === "cart" && (
        <main className="max-w-lg mx-auto px-4 py-10">
          <button
            onClick={() => setStep("menu")}
            className="text-sm text-gray-500 mb-6"
          >
            ← Seguir eligiendo
          </button>
          <div className="bg-white rounded-2xl border border-black/5 p-6 shadow-sm">
            <h1 className="font-serif text-2xl mb-6">Tu pedido</h1>
            {cart.length === 0 ? (
              <p className="text-gray-500 mb-6">Carrito vacio.</p>
            ) : (
              <div className="space-y-4 mb-6">
                {cart.map((item) => (
                  <div
                    key={item.mealId}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="flex-1">
                      <div className="font-medium">{item.name}</div>
                      <div className="text-sm text-gray-500">
                        ${item.price.toFixed(2)} c/u
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateQty(item.mealId, item.qty - 1)}
                        className="w-8 h-8 rounded-full border"
                      >
                        −
                      </button>
                      <span className="w-6 text-center">{item.qty}</span>
                      <button
                        onClick={() => updateQty(item.mealId, item.qty + 1)}
                        className="w-8 h-8 rounded-full border"
                      >
                        +
                      </button>
                    </div>
                    <div className="font-medium w-16 text-right">
                      ${(item.price * item.qty).toFixed(2)}
                    </div>
                  </div>
                ))}
                <div className="border-t pt-3 flex justify-between text-sm">
                  <span className="text-gray-500">Subtotal</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Entrega ({DELIVERY_ZONE})</span>
                  <span>${DELIVERY_FEE.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold text-lg">
                  <span>Total</span>
                  <span className="text-brand-700">${total.toFixed(2)}</span>
                </div>
              </div>
            )}
            <button
              disabled={!canCheckout()}
              onClick={() => {
                setSpecialMode(false);
                setStep("delivery");
              }}
              className={clsx(
                "w-full py-3.5 rounded-xl font-medium",
                canCheckout()
                  ? "bg-brand-600 text-white hover:bg-brand-700"
                  : "bg-gray-200 text-gray-400 cursor-not-allowed"
              )}
            >
              Continuar a entrega
            </button>
          </div>
        </main>
      )}

      {step === "delivery" && (
        <main className="max-w-lg mx-auto px-4 py-10">
          <button
            onClick={() => setStep(specialMode ? "home" : "cart")}
            className="text-sm text-gray-500 mb-6"
          >
            ← Atras
          </button>
          <div className="bg-white rounded-2xl border border-black/5 p-6 shadow-sm space-y-4">
            <h1 className="font-serif text-2xl mb-1">
              {specialMode ? "Pedido personalizado" : "Datos de entrega"}
            </h1>
            <p className="text-sm text-gray-500 mb-2">
              Solo <strong>{DELIVERY_ZONE}</strong>
            </p>

            {specialMode && (
              <div className="space-y-3 p-4 bg-brand-50 rounded-xl border border-brand-100">
                <label className="block text-sm font-medium">
                  Describe tu comida personalizada
                </label>
                <textarea
                  rows={3}
                  placeholder="Ej: pollo guisado, arroz, habichuelas, sin cebolla..."
                  value={specialRequest}
                  onChange={(e) => setSpecialRequest(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-600 focus:outline-none text-sm"
                />
                <label className="block text-sm font-medium">
                  Precio acordado (opcional)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Vacio = te contactamos para cotizar"
                  value={specialPrice}
                  onChange={(e) => setSpecialPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 focus:border-brand-600 focus:outline-none text-sm"
                />
              </div>
            )}

            {(
              [
                ["name", "Nombre completo", "text"],
                ["email", "Email", "email"],
                ["phone", "Telefono", "tel"],
                ["address", "Direccion en Charlotte", "text"],
                ["zip", "Codigo postal", "text"],
              ] as const
            ).map(([key, label, type]) => (
              <div key={key}>
                <label className="block text-sm font-medium mb-1">{label}</label>
                <input
                  type={type}
                  value={form[key]}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      [key]:
                        key === "zip"
                          ? e.target.value.replace(/\D/g, "").slice(0, 5)
                          : e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2.5 rounded-lg border border-gray-200 focus:border-brand-600 focus:outline-none"
                />
              </div>
            ))}

            <div>
              <label className="block text-sm font-medium mb-1">Fecha de entrega</label>
              <input
                type="date"
                value={form.deliveryDate}
                min={new Date().toISOString().slice(0, 10)}
                onChange={(e) =>
                  setForm((f) => ({ ...f, deliveryDate: e.target.value }))
                }
                className="w-full px-3 py-2.5 rounded-lg border border-gray-200 focus:border-brand-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Notas (opcional)</label>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Apto, porton, alergias..."
                className="w-full px-3 py-2.5 rounded-lg border border-gray-200 focus:border-brand-600 focus:outline-none"
              />
            </div>

            {error && (
              <div className="bg-red-50 text-red-700 text-sm p-3 rounded-xl">{error}</div>
            )}

            <button
              disabled={!canSubmitDelivery() || loading}
              onClick={handleCheckout}
              className={clsx(
                "w-full py-3.5 rounded-xl font-medium",
                canSubmitDelivery() && !loading
                  ? "bg-brand-600 text-white hover:bg-brand-700"
                  : "bg-gray-200 text-gray-400 cursor-not-allowed"
              )}
            >
              {loading
                ? "Procesando..."
                : specialMode && !specialPrice
                  ? "Enviar pedido personalizado"
                  : "Pagar con Stripe"}
            </button>
          </div>
        </main>
      )}
    </div>
  );
}
