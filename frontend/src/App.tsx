import { useState } from 'react';
import { Wind, LayoutDashboard, CalendarCheck, Shield, Home, MessageSquare, Sparkles } from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { QuestionnaireView } from './components/QuestionnaireView';
import { RoutineView } from './components/RoutineView';
import { FamilyShieldView } from './components/FamilyShieldView';
import { IndoorAdvisorView } from './components/IndoorAdvisorView';
import { ChatView } from './components/ChatView';
import type { RoutineResponse } from './types/routine';

type Tab = 'dashboard' | 'questionnaire' | 'routine' | 'family' | 'indoor' | 'chat';

export function App() {
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [currentRoutine, setCurrentRoutine] = useState<RoutineResponse | null>(null);

  const handleRoutineGenerated = (routine: RoutineResponse) => {
    setCurrentRoutine(routine);
    setActiveTab('routine');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center text-white shadow-xs">
            <Wind className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 leading-tight">Urban Air Guardian</h1>
            <p className="text-[11px] text-slate-500 font-medium">GenAI Urban Air Quality & Daily Routine Engine</p>
          </div>
        </div>

        {/* Global Action / Routine Trigger */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setActiveTab('questionnaire')}
            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center space-x-1.5 shadow-xs transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Create Daily Routine</span>
          </button>
        </div>
      </header>

      {/* Navigation Bar */}
      <nav className="bg-white border-b border-slate-200 px-6 overflow-x-auto">
        <div className="flex space-x-1 sm:space-x-2 py-2">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'dashboard' ? 'bg-emerald-50 text-emerald-700 font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard</span>
          </button>

          <button
            onClick={() => setActiveTab('questionnaire')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'questionnaire' ? 'bg-emerald-50 text-emerald-700 font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Questionnaire</span>
          </button>

          <button
            onClick={() => setActiveTab('routine')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'routine' ? 'bg-emerald-50 text-emerald-700 font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarCheck className="w-4 h-4" />
            <span>My Daily Routine</span>
            {currentRoutine && (
              <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block ml-0.5" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('family')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'family' ? 'bg-emerald-50 text-emerald-700 font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Family Air Shield</span>
          </button>

          <button
            onClick={() => setActiveTab('indoor')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'indoor' ? 'bg-emerald-50 text-emerald-700 font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>Indoor Advisor</span>
          </button>

          <button
            onClick={() => setActiveTab('chat')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition ${
              activeTab === 'chat' ? 'bg-emerald-50 text-emerald-700 font-bold' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>AI Assistant</span>
          </button>
        </div>
      </nav>

      {/* Main Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-6">
        {activeTab === 'dashboard' && <DashboardView />}

        {activeTab === 'questionnaire' && (
          <QuestionnaireView onRoutineGenerated={handleRoutineGenerated} />
        )}

        {activeTab === 'routine' && (
          currentRoutine ? (
            <RoutineView
              routine={currentRoutine}
              onRegenerateRequested={() => setActiveTab('questionnaire')}
            />
          ) : (
            <div className="text-center py-16 bg-white border border-slate-200 rounded-xl p-8 max-w-md mx-auto space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <CalendarCheck className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-800">No Routine Generated Yet</h3>
              <p className="text-xs text-slate-500">
                Complete the personalized activity questionnaire to have our AI generate an exposure-minimizing routine.
              </p>
              <button
                onClick={() => setActiveTab('questionnaire')}
                className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700"
              >
                Start Questionnaire
              </button>
            </div>
          )
        )}

        {activeTab === 'family' && <FamilyShieldView />}
        {activeTab === 'indoor' && <IndoorAdvisorView />}
        {activeTab === 'chat' && <ChatView />}
      </main>
    </div>
  );
}

export default App;
