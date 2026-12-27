import { useEffect, useState } from 'react';
import { Clock, Flame, Loader2, Plus, Search, ShieldAlert, Star, X } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { CITIES, CUISINES, type Dish, type Restaurant } from '../types';

interface ExploreRestaurantsPageProps {
  onRequireAuth?: () => void;
}

export function ExploreRestaurantsPage({ onRequireAuth }: ExploreRestaurantsPageProps) {
  const { user } = useAuth();
  const { addItem } = useCart();

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [city, setCity] = useState(user?.city ?? '');
  const [cuisine, setCuisine] = useState('');
  const [diet, setDiet] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [query, setQuery] = useState('');

  const [selectedRest, setSelectedRest] = useState<Restaurant | null>(null);
  const [menuDishes, setMenuDishes] = useState<Dish[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadRestaurants = async () => {
    setLoading(true);
    try {
      const res = await api.searchRestaurants({
        city: city || undefined,
        cuisine: cuisine || undefined,
        diet: diet || undefined,
        is_open: openOnly ? true : undefined,
        query: query || undefined,
        limit: 60,
      });
      setRestaurants(res.restaurants);
    } catch {
      setRestaurants([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRestaurants();
  }, [city, cuisine, diet, openOnly]);

  const openMenu = async (rest: Restaurant) => {
    setSelectedRest(rest);
    setMenuLoading(true);
    setFeedback(null);
    try {
      const res = await api.getMenu(rest.id);
      setMenuDishes(res.dishes);
    } catch {
      setMenuDishes([]);
    } finally {
      setMenuLoading(false);
    }
  };

  const handleAddDish = async (dish: Dish) => {
    if (!user) {
      onRequireAuth?.();
      return;
    }
    setFeedback(null);
    try {
      await addItem(dish.id, 1);
      setFeedback({ type: 'ok', text: `Added ${dish.name} to your cart!` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not add dish.',
      });
    }
  };

  return (
    <div className="h-full overflow-y-auto scrollbar-thin p-6 lg:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-charcoal">Explore Restaurants</h1>
          <p className="text-sm text-mutedInk mt-0.5">
            Real catalog of 120 restaurants &amp; 3,000 dishes across 6 cities.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-mutedInk absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadRestaurants()}
            placeholder="Search dish or restaurant..."
            className="w-full pl-9 pr-3 py-2.5 rounded-2xl border border-borderWarm bg-white text-sm focus:outline-none focus:ring-2 focus:ring-coral-400"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-borderWarm bg-white text-xs font-semibold text-charcoal"
        >
          <option value="">All Cities</option>
          {CITIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <select
          value={cuisine}
          onChange={(e) => setCuisine(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-borderWarm bg-white text-xs font-semibold text-charcoal"
        >
          <option value="">All Cuisines</option>
          {CUISINES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <select
          value={diet}
          onChange={(e) => setDiet(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-borderWarm bg-white text-xs font-semibold text-charcoal"
        >
          <option value="">Any Diet</option>
          <option value="veg">Veg</option>
          <option value="jain">Jain</option>
          <option value="eggetarian">Eggetarian</option>
          <option value="nonveg">Non-Veg</option>
        </select>

        <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-borderWarm bg-white text-xs font-semibold text-charcoal cursor-pointer">
          <input
            type="checkbox"
            checked={openOnly}
            onChange={(e) => setOpenOnly(e.target.checked)}
            className="accent-coral-500 rounded"
          />
          Open only
        </label>

        <button
          type="button"
          onClick={loadRestaurants}
          className="px-4 py-2 rounded-xl bg-charcoal text-white text-xs font-bold hover:bg-charcoal/90"
        >
          Apply
        </button>
      </div>

      {/* Restaurant grid */}
      {loading ? (
        <div className="py-20 flex items-center justify-center text-mutedInk gap-2 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-coral-500" />
          <span>Loading restaurants...</span>
        </div>
      ) : restaurants.length === 0 ? (
        <div className="py-20 text-center text-sm text-mutedInk">
          No restaurants matched your current filters.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {restaurants.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => openMenu(r)}
              className="text-left rounded-3xl bg-white border border-borderWarm p-5 shadow-card hover:border-coral-300 hover:shadow-soft transition-all space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-mono text-mutedInk">{r.id}</span>
                  <h3 className="text-base font-bold text-charcoal">{r.name}</h3>
                  <p className="text-xs text-mutedInk">{r.cuisine} • {r.city}</p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                    r.isOpen ? 'bg-emerald-50 text-leaf' : 'bg-red-50 text-red-700'
                  }`}
                >
                  {r.isOpen ? 'Open' : 'Closed'}
                </span>
              </div>

              <div className="flex items-center gap-4 text-xs font-semibold text-charcoal">
                <span className="inline-flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  {r.rating}
                </span>
                <span className="inline-flex items-center gap-1 text-mutedInk font-medium">
                  <Clock className="w-3.5 h-3.5 text-coral-500" />~{r.estimatedDeliveryMinutes} min
                </span>
                <span className="text-mutedInk font-medium">{'₹'.repeat(r.priceBand)}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Menu Modal */}
      {selectedRest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl bg-white border border-borderWarm shadow-soft overflow-hidden">
            <div className="px-6 py-4 border-b border-borderWarm flex items-center justify-between bg-cream/60">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-extrabold text-charcoal">{selectedRest.name}</h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      selectedRest.isOpen ? 'bg-emerald-50 text-leaf' : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {selectedRest.isOpen ? 'Open' : 'Closed'}
                  </span>
                </div>
                <p className="text-xs text-mutedInk">
                  {selectedRest.cuisine} • {selectedRest.city} • Hours {selectedRest.openHours} • ~{selectedRest.estimatedDeliveryMinutes} min
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRest(null)}
                className="p-2 rounded-xl hover:bg-warm text-mutedInk"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {feedback && (
              <div
                className={`mx-6 mt-4 rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-50 text-leaf border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}
              >
                {feedback.type === 'err' && <ShieldAlert className="w-4 h-4 shrink-0" />}
                <span>{feedback.text}</span>
              </div>
            )}

            <div className="flex-1 overflow-y-auto scrollbar-thin p-6 space-y-2.5">
              {menuLoading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-sm text-mutedInk">
                  <Loader2 className="w-4 h-4 animate-spin text-coral-500" /> Loading menu...
                </div>
              ) : (
                menuDishes.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-2xl border border-borderWarm p-4 flex items-center justify-between gap-4 hover:bg-cream/40 transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-charcoal">{d.name}</span>
                        <span className="text-[11px] font-mono text-mutedInk">{d.id}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            d.vegType === 'veg'
                              ? 'bg-emerald-50 text-leaf'
                              : d.vegType === 'egg'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {d.vegType}
                        </span>
                        {d.jainFriendly && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700">
                            Jain
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-mutedInk">
                        <span className="font-bold text-charcoal">₹{d.price}</span>
                        <span>Prep {d.prepMinutes}m</span>
                        <span className="inline-flex items-center gap-0.5">
                          <Flame className="w-3 h-3 text-coral-500" />
                          {d.spiceLevel}/5
                        </span>
                        <span>★{d.rating}</span>
                        {d.allergens.length > 0 && (
                          <span className="text-amber-700 font-medium">
                            Allergens: {d.allergens.join(', ')}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddDish(d)}
                      disabled={!selectedRest.isOpen}
                      className="shrink-0 px-3.5 py-2 rounded-xl bg-coral-500 hover:bg-coral-600 text-white text-xs font-bold flex items-center gap-1 disabled:opacity-40 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
