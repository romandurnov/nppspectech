const navCards = [
  {
    emoji: "📦",
    title: "Склад",
    description: "Управление складскими запасами и движением материалов",
    href: "/sklad",
  },
  {
    emoji: "📋",
    title: "Задания",
    description: "Производственные задания и их выполнение",
    href: "/zadania",
  },
  {
    emoji: "✂️",
    title: "Карта раскроя",
    description: "Планирование и оптимизация раскроя материалов",
    href: "/raskroi",
  },
  {
    emoji: "🔍",
    title: "КПК",
    description: "Контроль качества и проверка продукции",
    href: "/kpk",
  },
  {
    emoji: "⚠️",
    title: "Брак",
    description: "Регистрация, анализ и учёт бракованных изделий",
    href: "/brak",
  },
  {
    emoji: "📊",
    title: "Аналитика",
    description: "Отчёты, статистика и аналитика производства",
    href: "/analytics",
  },
];

export default function Home() {
  const today = new Date().toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="flex min-h-screen flex-col bg-[#0f1117] text-zinc-200">
      <header className="border-b border-zinc-800 px-6 py-8 sm:px-10">
        <div className="mx-auto max-w-5xl flex items-center gap-4">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#1D9E75]/15 text-2xl ring-1 ring-[#1D9E75]/30 select-none"
            aria-hidden
          >
            ⚙️
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              НПП Спецтех
            </h1>
            <p className="mt-0.5 text-sm text-zinc-400 sm:text-base">
              Производственная система управления
            </p>
          </div>
        </div>
      </header>

      <main className="flex-1 px-6 py-10 sm:px-10">
        <div className="mx-auto max-w-5xl">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {navCards.map((card) => (
              <a
                key={card.title}
                href={card.href}
                className="group flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 transition-all hover:border-[#1D9E75]/60 hover:bg-zinc-900 hover:shadow-lg hover:shadow-[#1D9E75]/5 focus:outline-none focus:ring-2 focus:ring-[#1D9E75]/70"
              >
                <span className="text-3xl transition-transform group-hover:scale-110">
                  {card.emoji}
                </span>
                <div>
                  <h2 className="text-lg font-semibold text-white group-hover:text-[#1D9E75]">
                    {card.title}
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-zinc-400">
                    {card.description}
                  </p>
                </div>
              </a>
            ))}
          </div>
        </div>
      </main>

      <footer className="border-t border-zinc-800 px-6 py-4 sm:px-10">
        <div className="mx-auto flex max-w-5xl flex-col gap-1 text-sm text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
          <span>{today}</span>
          <span>Дурнов Р.А.</span>
        </div>
      </footer>
    </div>
  );
}
