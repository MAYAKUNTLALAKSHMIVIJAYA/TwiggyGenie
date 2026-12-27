import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Mic, MicOff, Send, ShieldCheck, Sparkles, ShoppingBag, Volume2, VolumeX, X } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Sidebar, type AppView } from '../components/Sidebar';
import { CartPanel } from '../components/CartPanel';
import { ToolTracePanel } from '../components/ToolTracePanel';
import { MarkdownText } from '../components/MarkdownText';
import { OrderConfirmationModal } from '../components/OrderConfirmationModal';
import { ExploreRestaurantsPage } from './ExploreRestaurantsPage';
import { OrdersPage } from './OrdersPage';
import { ProfilePage } from './ProfilePage';
import { SettingsPage } from './SettingsPage';
import type { ChatMessage, Conversation, OrderPreview, ToolTraceEvent } from '../types';

function getTimeBasedSuggestions(): { label: string; prompts: string[] } {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 11) {
    return {
      label: 'Morning breakfast picks',
      prompts: [
        'Light South Indian breakfast under ₹250',
        'Get me Jain idli or dosa arriving in 30 minutes',
        'Kuch healthy aur mild bhejo under ₹300',
        'Show my current cart',
      ],
    };
  }
  if (hour >= 11 && hour < 16) {
    return {
      label: 'Lunch time suggestions',
      prompts: [
        'Order something spicy under ₹300 arriving in 30 minutes',
        'Get me a light Jain lunch',
        'Kuch paneer under ₹350 dikhao',
        'Show my current cart',
      ],
    };
  }
  if (hour >= 16 && hour < 19) {
    return {
      label: 'Evening snack ideas',
      prompts: [
        'Street food snacks under ₹200 arriving fast',
        'Something sweet dessert under ₹150',
        'Halka aur tasty snack under ₹250',
        'Where is my order?',
      ],
    };
  }
  return {
    label: 'Dinner cravings tonight',
    prompts: [
      'Order something spicy under ₹350 arriving in 35 minutes',
      'Chicken biryani for two',
      'Kuch veg aur kam mirch dinner under ₹400',
      'Where is my order?',
    ],
  };
}

export function ChatDashboard() {
  const { user, logout } = useAuth();
  const { cart, setCart, updateQty, removeItem, clearCart } = useCart();

  const [view, setView] = useState<AppView>('chat');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [streamingTraces, setStreamingTraces] = useState<ToolTraceEvent[]>([]);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const [previewModal, setPreviewModal] = useState<OrderPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [placingOrder, setPlacingOrder] = useState(false);

  // Bonus: Voice ordering (Web Speech API) & Time-of-day suggestions
  const [listening, setListening] = useState(false);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const timeSuggestions = getTimeBasedSuggestions();

  const endRef = useRef<HTMLDivElement>(null);

  const speakText = (text: string) => {
    if (!voiceReplyEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const plain = text.replace(/[*`>#]/g, '').replace(/\s+/g, ' ').slice(0, 320);
      const utter = new SpeechSynthesisUtterance(plain);
      utter.lang = 'en-IN';
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech synthesis errors
    }
  };

  const toggleVoiceInput = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as Record<string, any>;
    const SpeechRec = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!SpeechRec) {
      alert('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    const recognition = new SpeechRec();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setInput(transcript);
        sendMessage(transcript);
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const loadConversations = async () => {
    try {
      const res = await api.listConversations();
      setConversations(res.conversations);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, streamingTraces]);

  if (!user) return null;

  const handleSelectConversation = async (id: string) => {
    setActiveConvId(id);
    try {
      const res = await api.getConversation(id);
      setMessages(res.conversation.messages ?? []);
    } catch {
      setMessages([]);
    }
  };

  const handleNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setStreamingTraces([]);
  };

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || sending) return;

    setInput('');
    setSending(true);
    setStreamingTraces([]);

    const tempUserMsg: ChatMessage = {
      id: `temp-u-${Date.now()}`,
      conversationId: activeConvId ?? 'pending',
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
    };
    const assistantId = `temp-a-${Date.now()}`;
    const tempAssistantMsg: ChatMessage = {
      id: assistantId,
      conversationId: activeConvId ?? 'pending',
      role: 'assistant',
      content: '',
      toolTraces: [],
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempUserMsg, tempAssistantMsg]);

    let finalReply = '';
    let collectedTraces: ToolTraceEvent[] = [];

    await api.streamChat(
      { conversationId: activeConvId ?? undefined, message: content },
      {
        onToken: (chunk) => {
          finalReply += chunk;
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, content: finalReply } : m))
          );
        },
        onToolStart: (toolName, inputSummary) => {
          const running: ToolTraceEvent = {
            id: `run-${toolName}-${Date.now()}`,
            toolName,
            inputSummary,
            status: 'running',
            resultSummary: 'Executing MCP tool...',
            timestamp: new Date().toISOString(),
          };
          setStreamingTraces((prev) => [...prev, running]);
        },
        onToolEnd: (trace) => {
          collectedTraces = [...collectedTraces, trace];
          setStreamingTraces((prev) => {
            const copy = [...prev];
            const idx = copy.findIndex((t) => t.toolName === trace.toolName && t.status === 'running');
            if (idx >= 0) copy[idx] = trace;
            else copy.push(trace);
            return copy;
          });
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, toolTraces: collectedTraces } : m))
          );
        },
        onCartUpdate: (updatedCart) => {
          setCart(updatedCart);
        },
        onPreviewUpdate: (p) => {
          if (p) {
            const raw = p as unknown as Record<string, unknown>;
            const normalized: OrderPreview = {
              confirmationId: String(raw.confirmationId ?? raw.confirmation_id ?? ''),
              expiresAt: String(raw.expiresAt ?? raw.expires_at ?? ''),
              restaurantId: String(raw.restaurantId ?? raw.restaurant_id ?? ''),
              restaurantName: String(raw.restaurantName ?? raw.restaurant_name ?? ''),
              deliveryAddress: String(raw.deliveryAddress ?? raw.delivery_address ?? ''),
              deliveryInstructions: (raw.deliveryInstructions ?? raw.delivery_instructions ?? null) as string | null,
              items: (Array.isArray(raw.items) ? raw.items : []) as OrderPreview['items'],
              subtotal: Number(raw.subtotal ?? 0),
              deliveryFee: Number(raw.deliveryFee ?? raw.delivery_fee ?? 0),
              total: Number(raw.total ?? 0),
              estimatedDeliveryMinutes: Number(
                raw.estimatedDeliveryMinutes ?? raw.estimated_delivery_minutes ?? 0
              ),
              etaSource: (raw.etaSource ?? raw.eta_source ?? 'city_fallback') as OrderPreview['etaSource'],
              requiresHighTotalAcknowledgement: Boolean(
                raw.requiresHighTotalAcknowledgement ?? raw.requires_high_total_acknowledgement ?? false
              ),
              acknowledgedHighTotal: Boolean(
                raw.acknowledgedHighTotal ?? raw.acknowledged_high_total ?? false
              ),
              budgetExceeded: Boolean(raw.budgetExceeded ?? raw.budget_exceeded ?? false),
              userBudget: Number(raw.userBudget ?? raw.user_budget ?? 0),
              warnings: (Array.isArray(raw.warnings) ? raw.warnings : []) as string[],
            };
            setPreviewModal(normalized);
          }
        },
        onDone: (result) => {
          setActiveConvId(result.conversationId);
          setCart(result.cart);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    conversationId: result.conversationId,
                    content: result.reply,
                    toolTraces: result.toolTraces,
                  }
                : m
            )
          );
          setStreamingTraces([]);
          speakText(result.reply);
          loadConversations();
        },
        onError: (msg) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, content: `Sorry, something went wrong: ${msg}` }
                : m
            )
          );
          setStreamingTraces([]);
        },
      }
    );

    setSending(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage();
  };

  const handlePreviewCheckout = async () => {
    setPreviewError(null);
    try {
      const res = await api.previewOrder();
      setPreviewModal(res.preview);
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'Unable to preview order.');
      setView('chat');
    }
  };

  const handleConfirmOrder = async (acknowledgeHighTotal: boolean) => {
    if (!previewModal) return;
    setPlacingOrder(true);
    setPreviewError(null);
    try {
      let confirmationId = previewModal.confirmationId;
      if (previewModal.requiresHighTotalAcknowledgement && !previewModal.acknowledgedHighTotal) {
        if (!acknowledgeHighTotal) {
          setPreviewError('Please acknowledge the total above ₹2,000 before placing the order.');
          setPlacingOrder(false);
          return;
        }
        const rePreview = await api.previewOrder({
          deliveryInstructions: previewModal.deliveryInstructions ?? undefined,
          acknowledgeHighTotal: true,
        });
        confirmationId = rePreview.preview.confirmationId;
        setPreviewModal(rePreview.preview);
      }

      const { order } = await api.placeOrder(confirmationId);
      setPreviewModal(null);
      setCart(null);
      // Reload fresh empty cart
      const cartRes = await api.getCart();
      setCart(cartRes.cart);

      setMessages((prev) => [
        ...prev,
        {
          id: `ord-msg-${Date.now()}`,
          conversationId: activeConvId ?? 'local',
          role: 'assistant',
          content: `Order confirmed and placed!\n\n- **Order ID:** \`${order.id}\`\n- **Restaurant:** ${order.restaurantName}\n- **Status:** ${order.status}\n- **Final Total:** ₹${order.total}\n- **Estimated Delivery:** ~${order.estimatedDeliveryMinutes} min`,
          createdAt: new Date().toISOString(),
        },
      ]);
      setView('orders');
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'Failed to place order.');
    } finally {
      setPlacingOrder(false);
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-cream">
      {/* Left sidebar */}
      <div className="hidden md:block h-full">
        <Sidebar
          user={user}
          activeView={view}
          conversations={conversations}
          activeConversationId={activeConvId}
          onNavigate={setView}
          onNewChat={handleNewChat}
          onSelectConversation={handleSelectConversation}
          onLogout={logout}
        />
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Top bar */}
        <header className="h-14 px-5 border-b border-borderWarm bg-white/90 backdrop-blur flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-charcoal">
              <Sparkles className="w-4 h-4 text-coral-500" />
              {view === 'chat'
                ? 'Genie Assistant'
                : view === 'explore'
                  ? 'Explore'
                  : view === 'orders'
                    ? 'Orders'
                    : view === 'profile'
                      ? 'Profile'
                      : 'MCP & Settings'}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cream border border-borderWarm text-[11px] font-medium text-mutedInk">
              <ShieldCheck className="w-3 h-3 text-leaf" />
              {user.city} • {user.diet}
              {user.allergens.length > 0 ? ` • no ${user.allergens.join(', ')}` : ''}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Compact mobile view switchers */}
            <div className="flex md:hidden items-center gap-1 text-[11px] font-bold">
              {(['chat', 'explore', 'orders', 'profile'] as AppView[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={`px-2 py-1 rounded-lg capitalize ${view === v ? 'bg-coral-50 text-coral-600' : 'text-mutedInk'}`}
                >
                  {v}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setMobileCartOpen(true)}
              className="lg:hidden relative px-3 py-1.5 rounded-xl bg-coral-50 text-coral-600 text-xs font-bold flex items-center gap-1"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{cart?.itemCount ?? 0}</span>
            </button>
          </div>
        </header>

        {/* Active View Body */}
        <div className="flex-1 min-h-0 flex">
          <main className="flex-1 min-w-0 h-full flex flex-col">
            {view === 'chat' && (
              <>
                <div className="flex-1 overflow-y-auto scrollbar-thin p-5 lg:p-8 space-y-5">
                  {messages.length === 0 ? (
                    <div className="max-w-xl mx-auto py-12 text-center space-y-6">
                      <div className="w-14 h-14 rounded-2xl bg-coral-500 text-white flex items-center justify-center mx-auto shadow-soft">
                        <Sparkles className="w-7 h-7" />
                      </div>
                      <div className="space-y-2">
                        <h1 className="text-3xl font-extrabold tracking-tight text-charcoal">
                          What are you craving, {user.name.split(' ')[0]}?
                        </h1>
                        <p className="text-sm text-mutedInk leading-relaxed">
                          I'll search real menus in <strong>{user.city}</strong>, enforce your <strong>{user.diet}</strong> diet{user.allergens.length > 0 ? ` and block ${user.allergens.join(', ')}` : ''}, and always ask before placing an order.
                        </p>
                      </div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-coral-600">
                        {timeSuggestions.label} • Voice &amp; Hinglish Ready
                      </p>
                      <div className="grid sm:grid-cols-2 gap-2.5 text-left">
                        {timeSuggestions.prompts.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => sendMessage(prompt)}
                            className="p-3.5 rounded-2xl bg-white border border-borderWarm hover:border-coral-300 hover:shadow-card text-xs font-semibold text-charcoal transition-all"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="max-w-3xl mx-auto space-y-5">
                      {messages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                        >
                          {msg.role === 'user' ? (
                            <div className="max-w-[82%] rounded-3xl rounded-tr-md bg-charcoal text-white px-5 py-3 text-sm leading-relaxed shadow-sm">
                              {msg.content}
                            </div>
                          ) : (
                            <div className="max-w-[92%] w-full rounded-3xl rounded-tl-md bg-white border border-borderWarm px-5 py-4 shadow-card">
                              {msg.content ? (
                                <MarkdownText content={msg.content} />
                              ) : (
                                <div className="flex items-center gap-1.5 py-1">
                                  <span className="typing-dot w-2 h-2 rounded-full bg-coral-400" />
                                  <span className="typing-dot w-2 h-2 rounded-full bg-coral-400" />
                                  <span className="typing-dot w-2 h-2 rounded-full bg-coral-400" />
                                </div>
                              )}
                              {msg.toolTraces && msg.toolTraces.length > 0 && (
                                <ToolTracePanel traces={msg.toolTraces} />
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                      <div ref={endRef} />
                    </div>
                  )}
                </div>

                {/* Chat Composer */}
                <div className="border-t border-borderWarm bg-white px-4 py-3.5 shrink-0">
                  <form onSubmit={handleSubmit} className="max-w-3xl mx-auto flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleVoiceInput}
                      disabled={sending}
                      title={listening ? 'Stop listening' : 'Voice order (Speech input)'}
                      className={`p-3 rounded-2xl border transition-colors shrink-0 ${
                        listening
                          ? 'bg-red-500 border-red-500 text-white animate-pulse'
                          : 'bg-cream border-borderWarm text-charcoal hover:border-coral-400 hover:text-coral-600'
                      }`}
                    >
                      {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoiceReplyEnabled((v) => !v)}
                      title={voiceReplyEnabled ? 'Mute voice replies' : 'Read replies aloud'}
                      className={`p-3 rounded-2xl border transition-colors shrink-0 ${
                        voiceReplyEnabled
                          ? 'bg-coral-50 border-coral-300 text-coral-600'
                          : 'bg-cream border-borderWarm text-mutedInk hover:text-charcoal'
                      }`}
                    >
                      {voiceReplyEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                    </button>
                    <input
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      disabled={sending}
                      placeholder={
                        listening
                          ? 'Listening... speak your order in English or Hinglish'
                          : 'Ask Genie in English or Hinglish... e.g. "Kuch spicy veg under ₹300"'
                      }
                      className="flex-1 px-4 py-3 rounded-2xl border border-borderWarm bg-cream/60 text-sm focus:outline-none focus:ring-2 focus:ring-coral-400 disabled:opacity-60"
                    />
                    <button
                      type="submit"
                      disabled={sending || !input.trim()}
                      className="px-5 py-3 rounded-2xl bg-coral-500 hover:bg-coral-600 text-white text-sm font-bold flex items-center gap-2 shadow-sm transition-colors disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                      <span className="hidden sm:inline">Send</span>
                    </button>
                  </form>
                </div>
              </>
            )}

            {view === 'explore' && <ExploreRestaurantsPage />}
            {view === 'orders' && <OrdersPage />}
            {view === 'profile' && <ProfilePage />}
            {view === 'settings' && <SettingsPage />}
          </main>

          {/* Right Live Cart Panel (desktop) */}
          <div className="hidden lg:block w-80 xl:w-96 shrink-0 h-full">
            <CartPanel
              cart={cart}
              busy={sending || placingOrder}
              onUpdateQty={updateQty}
              onRemoveItem={removeItem}
              onClearCart={clearCart}
              onPreviewCheckout={handlePreviewCheckout}
            />
          </div>
        </div>
      </div>

      {/* Mobile Cart Drawer */}
      {mobileCartOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end bg-charcoal/40 backdrop-blur-sm">
          <div className="w-80 max-w-full h-full bg-white flex flex-col">
            <div className="px-4 py-2 border-b border-borderWarm flex justify-end">
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="p-1.5 rounded-lg hover:bg-warm"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <CartPanel
                cart={cart}
                busy={sending || placingOrder}
                onUpdateQty={updateQty}
                onRemoveItem={removeItem}
                onClearCart={clearCart}
                onPreviewCheckout={() => {
                  setMobileCartOpen(false);
                  handlePreviewCheckout();
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Order Confirmation Modal */}
      {previewModal && (
        <OrderConfirmationModal
          preview={previewModal}
          submitting={placingOrder}
          error={previewError}
          onCancel={() => {
            setPreviewModal(null);
            setPreviewError(null);
          }}
          onConfirm={handleConfirmOrder}
        />
      )}
    </div>
  );
}
