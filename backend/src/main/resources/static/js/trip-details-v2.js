// ========================================
// Trip Details Page - AI Itinerary Manager
// ========================================

// Initialize global state
(function initializeGlobals() {
  const metadataEl = document.getElementById('trip-metadata');
  
  window.tripState = {
    // Ensure tripId is always resolved correctly.
    // Some browsers/Thymeleaf renders may not have populated metadata yet.
    tripId: extractTripId(metadataEl),
    savedCount: extractSavedCount(metadataEl),
    currentPlan: null,
    isGenerating: false,
    isSaving: false,
    isLoadingPlan: false,
    maxPlans: 3,
    activePlanId: null // track which saved plan is currently displayed
  };

  function extractTripId(el) {
    const fromMeta = el ? Number(el.getAttribute('data-trip-id')) : 0;
    if (fromMeta && fromMeta > 0) return fromMeta;

    // Fallback to URL
    const url = new URL(window.location.href);
    const idParam = url.searchParams.get('id') || url.pathname.split('/').filter(Boolean).pop();
    const fromUrl = Number(idParam);
    return !isNaN(fromUrl) && fromUrl > 0 ? fromUrl : 0;
  }


  function extractSavedCount(el) {
    return el ? Number(el.getAttribute('data-saved-count')) || 0 : 0;
  }

  console.log('🚀 Trip State Initialized:', window.tripState);
})();

// ========================================
// Plan Generation (UNCHANGED - preserve existing behavior)
// ========================================

window.generatePlan = function() {
  const state = window.tripState;
  
  // Validation
  if (state.isGenerating || state.isSaving || state.isLoadingPlan) {
    showNotification('Already processing. Please wait...', 'info');
    return;
  }

  const nextPlanNum = state.savedCount + 1;
  if (nextPlanNum > state.maxPlans) {
    showNotification(`Maximum ${state.maxPlans} plans reached for this trip.`, 'error');
    return;
  }

  if (!state.tripId || state.tripId <= 0) {
    showNotification('Error: Trip ID not found.', 'error');
    return;
  }

  // Get preferences
  const prefInput = document.getElementById('user-preferences');
  const preferences = prefInput ? prefInput.value.trim() : '';

  // Update UI
  state.isGenerating = true;
  state.activePlanId = null;
  updateButtonStates();
  showLoading(true);
  showNotification(`Generating Plan ${nextPlanNum} of ${state.maxPlans}...`, 'info');

  // Build URL
  let url = `/api/trips/${state.tripId}/itinerary/plan/${nextPlanNum}`;
  if (preferences) {
    url += `?preferences=${encodeURIComponent(preferences)}`;
  }

  console.log('📡 Fetching plan from:', url);

  // Fetch plan
  fetch(url, { method: 'GET' })
    .then(handleResponse)
    .then(validatePlanResponse)
    .then(parsePlanData)
    .then(displayGeneratedPlan)
    .catch(handleGenerateError)
    .finally(() => {
      state.isGenerating = false;
      updateButtonStates();
      showLoading(false);
    });
};

function handleResponse(response) {
  if (!response.ok) {
    return response.text().then(text => {
      throw new Error(`HTTP ${response.status}: ${text}`);
    });
  }
  return response.json();
}

function validatePlanResponse(data) {
  if (!data) {
    throw new Error('Empty response from server');
  }
  if (data.error) {
    throw new Error(data.error);
  }
  if (!data.plan) {
    throw new Error('No plan data returned from API');
  }
  return data;
}

function parsePlanData(response) {
  try {
    // The "plan" field is a JSON string that needs to be parsed
    const planObj = typeof response.plan === 'string' 
      ? JSON.parse(response.plan) 
      : response.plan;
    
    if (!planObj || typeof planObj !== 'object') {
      throw new Error('Invalid plan format');
    }

    console.log('✅ Plan parsed successfully:', planObj);
    return planObj;
  } catch (err) {
    throw new Error(`Failed to parse plan: ${err.message}`);
  }
}

function displayGeneratedPlan(planObj) {
  window.tripState.currentPlan = planObj;
  
  const planDisplay = document.getElementById('plan-display');
  const planContent = document.getElementById('plan-content');
  
  if (!planContent) {
    throw new Error('Plan display container not found');
  }

  // Render the plan HTML
  planContent.innerHTML = renderPlanHTML(planObj);
  planDisplay.style.display = 'block';

  // Show message and update buttons
  const planNum = window.tripState.savedCount + 1;
  showNotification(`✨ Plan ${planNum} generated! Click "Save Plan" to keep it.`, 'success');
  
  // Hide the no-plan message
  const noMsg = document.getElementById('no-plan-msg');
  if (noMsg) noMsg.style.display = 'none';
  
  // Deselect any active saved plan button
  document.querySelectorAll('.saved-plan-btn').forEach(btn => btn.classList.remove('active'));
}

function handleGenerateError(error) {
  console.error('❌ Plan generation error:', error);
  showNotification(`Error: ${error.message}`, 'error');
  window.tripState.currentPlan = null;
}

// ========================================
// Plan Saving - Save RENDERED HTML (snapshot)
// ========================================

window.savePlan = function() {
  const state = window.tripState;

  // Validation
  if (state.isSaving || state.isGenerating) {
    showNotification('Already processing. Please wait...', 'info');
    return;
  }

  if (!state.tripId || state.tripId <= 0) {
    showNotification('Error: Trip ID not found.', 'error');
    return;
  }

  if (state.savedCount >= state.maxPlans) {
    showNotification(`Maximum ${state.maxPlans} plans already saved.`, 'error');
    return;
  }

  // Capture the rendered HTML from the plan display container
  const planContent = document.getElementById('plan-content');
  if (!planContent || !planContent.innerHTML || planContent.innerHTML.trim() === '') {
    showNotification('No plan content to save. Generate a plan first.', 'warning');
    return;
  }

  const renderedHtml = planContent.innerHTML;

  // Update UI
  state.isSaving = true;
  updateButtonStates();
  document.getElementById('save-btn').disabled = true;
  showNotification('Saving plan...', 'info');

  console.log('💾 Saving rendered HTML plan for trip:', state.tripId);

  // Send rendered HTML to new API endpoint
  fetch(`/api/trips/${state.tripId}/saved-plans`, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify({ renderedHtml: renderedHtml })
  })
    .then(handleResponse)
    .then(handleSaveSuccess)
    .catch(handleSaveError)
    .finally(() => {
      state.isSaving = false;
      updateButtonStates();
    });
};

function handleSaveSuccess(response) {
  if (!response.success) {
    showNotification(response.error || 'Save failed.', 'error');
    return;
  }
  
  console.log('✅ Plan saved successfully:', response);
  
  window.tripState.savedCount++;
  window.tripState.currentPlan = null;
  window.tripState.activePlanId = response.plan ? response.plan.id : null;

  showNotification(response.message || '✨ Plan saved successfully!', 'success');

  // Hide plan display
  document.getElementById('plan-display').style.display = 'none';

  // Check if max reached
  if (window.tripState.savedCount >= window.tripState.maxPlans) {
    showNotification('Maximum plans reached.', 'info');
  }

  // Reload page to show saved plans
  setTimeout(() => {
    window.location.reload();
  }, 1500);
}

function handleSaveError(error) {
  console.error('❌ Save error:', error);
  showNotification(`Save failed: ${error.message}`, 'error');
}

// ========================================
// Load Saved Plan - Render exact saved HTML
// ========================================

window.loadSavedPlan = function(planId, planName) {
  const state = window.tripState;
  
  if (state.isLoadingPlan) return;
  
  state.isLoadingPlan = true;
  updateButtonStates();
  
  showNotification(`Loading ${planName}...`, 'info');
  
  // Mark button as active
  document.querySelectorAll('.saved-plan-btn').forEach(btn => {
    btn.classList.toggle('active', String(btn.dataset.planId) === String(planId));
  });
  
  // Fetch the saved plan's HTML content
  fetch(`/api/trips/${state.tripId}/saved-plans/${planId}`, {
    method: 'GET',
    headers: { 'Accept': 'application/json' }
  })
    .then(handleResponse)
    .then(data => {
      if (!data.success || !data.plan) {
        throw new Error(data.error || 'Failed to load saved plan');
      }
      
      const plan = data.plan;
      const htmlContent = plan.renderedHtmlContent;
      
      if (!htmlContent) {
        throw new Error('Saved plan has no content');
      }
      
      // Display the saved HTML exactly as rendered when saved
      const planDisplay = document.getElementById('plan-display');
      const planContent = document.getElementById('plan-content');
      
      if (planContent) {
        planContent.innerHTML = htmlContent;
      }
      
      if (planDisplay) {
        planDisplay.style.display = 'block';
      }
      
      // Hide no-plan message
      const noMsg = document.getElementById('no-plan-msg');
      if (noMsg) noMsg.style.display = 'none';
      
      state.activePlanId = planId;
      state.currentPlan = null; // clear generated plan since we're viewing saved
      
      showNotification(`📋 Showing ${planName}`, 'success');
      console.log(`✅ Loaded saved plan: ${planName} (id=${planId})`);
    })
    .catch(error => {
      console.error('❌ Error loading saved plan:', error);
      showNotification(`Error loading plan: ${error.message}`, 'error');
    })
    .finally(() => {
      state.isLoadingPlan = false;
      updateButtonStates();
    });
};

// ========================================
// Plan Display
// ========================================

function renderPlanHTML(plan) {
  let html = '';

  // Summary
  if (plan.summary) {
    html += `<p class="plan-summary" style="font-size:1.05rem;margin-bottom:1rem;line-height:1.5;color:var(--text-primary);">${escapeHtml(plan.summary)}</p>`;
  }

  // Meta info
  html += '<div class="plan-meta" style="display:flex;gap:1.5rem;margin:1.5rem 0;flex-wrap:wrap;">';
  
  if (plan.durationDays) {
    html += `<div class="plan-meta-item" style="display:flex;align-items:center;gap:0.5rem;color:var(--text-primary);"><i class="bi bi-calendar-event" style="color:var(--primary-solid);font-size:1.1rem;"></i><span>${plan.durationDays} ${plan.durationDays === 1 ? 'day' : 'days'}</span></div>`;
  }

  if (plan.budget != null && !isNaN(plan.budget)) {
    html += `<div class="plan-meta-item" style="display:flex;align-items:center;gap:0.5rem;color:var(--text-primary);"><i class="bi bi-currency-rupee" style="color:var(--success);font-size:1.1rem;"></i><span>₹${plan.budget}</span></div>`;
  }

  if (plan.travelers) {
    html += `<div class="plan-meta-item" style="display:flex;align-items:center;gap:0.5rem;color:var(--text-primary);"><i class="bi bi-people" style="color:var(--accent);font-size:1.1rem;"></i><span>${plan.travelers} ${plan.travelers === 1 ? 'traveler' : 'travelers'}</span></div>`;
  }

  if (plan.overallWeather) {
    const weather = plan.overallWeather;
    const icon = getWeatherIcon(weather.condition);
    html += `<div class="plan-meta-item" style="display:flex;align-items:center;gap:0.5rem;color:var(--text-primary);"><i class="bi ${icon}" style="color:var(--primary-solid);font-size:1.1rem;"></i><span>${weather.condition || 'Pleasant'} (${weather.temperatureC || 25}°C)</span></div>`;
  }

  html += '</div>';

  // Budget breakdown
  if (plan.budgetBreakdown) {
    html += '<div class="plan-section" style="margin:2rem 0;"><h6 style="margin-bottom:1rem;font-size:1.1rem;color:var(--text-primary);">Budget Breakdown</h6>';
    html += '<div class="budget-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:1rem;">';

    const breakdown = plan.budgetBreakdown;
    const items = [
      { label: 'Accommodation', value: breakdown.accommodation, icon: 'bi-house' },
      { label: 'Food', value: breakdown.food, icon: 'bi-cup-hot' },
      { label: 'Transport', value: breakdown.transport, icon: 'bi-bus-front' },
      { label: 'Activities', value: breakdown.activities, icon: 'bi-ticket' },
      { label: 'Miscellaneous', value: breakdown.miscellaneous, icon: 'bi-bag' }
    ];

    items.forEach(item => {
      html += `<div class="budget-item" style="display:flex;flex-direction:column;gap:0.15rem;padding:0.55rem 0.75rem;background:rgba(102,126,234,0.08);border-radius:10px;border-left:3px solid var(--primary-solid);">
        <div style="font-size:0.75rem;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item.label}</div>
        <div style="font-weight:700;color:var(--success);font-size:1rem;">₹${item.value || 0}</div>
      </div>`;
    });

    html += '</div></div>';
  }

  // Daily itinerary
  if (plan.itinerary && Array.isArray(plan.itinerary) && plan.itinerary.length > 0) {
    html += '<div class="plan-section" style="margin:2rem 0;"><h6 style="margin-bottom:1rem;font-size:1.1rem;color:var(--text-primary);">Daily Itinerary</h6>';

    plan.itinerary.forEach((day, dayIdx) => {
      html += `<div class="itinerary-day" style="margin-bottom:2rem;padding:1rem;background:rgba(102,126,234,0.04);border-radius:12px;border-left:4px solid var(--primary-solid);">`;
      
      // Day header
      html += `<div class="itinerary-day-header" style="display:flex;align-items:center;gap:1rem;margin-bottom:1rem;flex-wrap:wrap;">`;
      html += `<span style="font-weight:700;font-size:1.05rem;color:var(--primary-solid);">${day.day || `Day ${dayIdx + 1}`}</span>`;
      
      if (day.theme) {
        html += `<span style="color:var(--accent);font-style:italic;"> — ${day.theme}</span>`;
      }
      
      if (day.weather) {
        const dw = day.weather;
        const dwIcon = getWeatherIcon(dw.condition);
        html += `<span style="display:inline-flex;align-items:center;gap:0.3rem;background:rgba(102,126,234,0.15);padding:4px 10px;border-radius:16px;font-size:0.85rem;color:var(--primary-solid);"><i class="bi ${dwIcon}"></i> ${dw.condition || 'Pleasant'} ${dw.temperatureC || 25}°C</span>`;
      }
      
      html += '</div>';

      // Activities
      if (day.activities && Array.isArray(day.activities) && day.activities.length > 0) {
        html += '<div class="itinerary-activities">';

        day.activities.forEach(act => {
          html += `<div style="margin-bottom:1.5rem;padding:1rem;background:white;border-radius:10px;border:1px solid var(--border-color);">`;
          
          // Activity header
          html += `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;margin-bottom:0.5rem;">`;
          html += `<div style="flex:1;">`;
          html += `<div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.5rem;">`;
          html += `<span style="background:var(--primary-gradient);color:white;padding:3px 12px;border-radius:8px;font-size:0.85rem;font-weight:600;">${act.time || 'Anytime'}</span>`;
          html += `<span style="font-weight:700;color:var(--text-primary);font-size:1rem;">${act.title || 'Activity'}</span>`;
          html += '</div>';

          if (act.description) {
            html += `<p style="margin:0.5rem 0;color:var(--text-secondary);font-size:0.95rem;line-height:1.4;">${escapeHtml(act.description)}</p>`;
          }

          if (act.location) {
            html += `<div style="font-size:0.9rem;color:var(--text-muted);margin-top:0.5rem;"><i class="bi bi-geo-alt"></i> ${escapeHtml(act.location)}</div>`;
          }

          html += '</div>';

          // Activity meta (right side)
          html += `<div style="text-align:right;flex-shrink:0;">`;
          if (act.estimatedCost) {
            html += `<div style="font-weight:700;color:var(--success);font-size:1.05rem;">₹${act.estimatedCost}</div>`;
          }
          if (act.crowdLevel) {
            const crowdColor = act.crowdLevel === 'Low' ? 'var(--success)' : (act.crowdLevel === 'High' ? 'var(--danger)' : 'var(--warning)');
            html += `<div style="font-size:0.9rem;color:${crowdColor};margin-top:0.5rem;"><i class="bi bi-people"></i> ${act.crowdLevel}</div>`;
          }
          if (act.bestVisitTime) {
            html += `<div style="font-size:0.9rem;color:var(--text-muted);margin-top:0.25rem;"><i class="bi bi-clock"></i> ${act.bestVisitTime}</div>`;
          }
          html += '</div>';
          html += '</div>';

          // Additional info
          if (act.weather || act.specialNotes || act.travelTip) {
            html += '<div style="margin-top:0.75rem;padding-top:0.75rem;border-top:1px dashed var(--border-color);">';

            if (act.weather && act.weather.travelAdvice) {
              html += `<div style="font-size:0.9rem;color:var(--text-secondary);margin-bottom:0.5rem;"><i class="bi bi-info-circle"></i> ${act.weather.travelAdvice}</div>`;
            }

            if (act.specialNotes && Array.isArray(act.specialNotes)) {
              act.specialNotes.forEach(note => {
                html += `<div style="display:inline-block;background:rgba(239,68,68,0.1);color:#ef4444;padding:3px 8px;border-radius:6px;font-size:0.85rem;margin-right:0.5rem;margin-bottom:0.5rem;">${escapeHtml(note)}</div>`;
              });
            }

            if (act.travelTip) {
              html += `<div style="font-size:0.9rem;color:var(--primary-solid);margin-top:0.5rem;"><i class="bi bi-lightbulb"></i> ${escapeHtml(act.travelTip)}</div>`;
            }

            html += '</div>';
          }

          html += '</div>';
        });

        html += '</div>';
      }

      html += '</div>';
    });

    html += '</div>';
  }

  // Travel tips
  if (plan.travelTips && Array.isArray(plan.travelTips) && plan.travelTips.length > 0) {
    html += '<div class="plan-section" style="margin:2rem 0;"><h6 style="margin-bottom:1rem;font-size:1.1rem;color:var(--text-primary);">Travel Tips</h6>';
    html += '<ul style="list-style:none;padding:0;">';

    plan.travelTips.forEach(tip => {
      html += `<li style="padding:0.75rem 0;padding-left:2rem;position:relative;color:var(--text-primary);line-height:1.5;"><i class="bi bi-check-circle" style="position:absolute;left:0;top:0.5rem;color:var(--success);"></i> ${escapeHtml(tip)}</li>`;
    });

    html += '</ul></div>';
  }

  return html;
}

function getWeatherIcon(condition) {
  if (!condition) return 'bi-sun';
  const c = condition.toLowerCase();
  if (c.includes('sunny') || c.includes('clear')) return 'bi-sun';
  if (c.includes('cloud') || c.includes('overcast')) return 'bi-cloud';
  if (c.includes('rain')) return 'bi-rain';
  if (c.includes('snow')) return 'bi-snow';
  if (c.includes('storm') || c.includes('thunder')) return 'bi-lightning';
  if (c.includes('humid')) return 'bi-droplet';
  if (c.includes('fog') || c.includes('mist')) return 'bi-cloud-fog';
  if (c.includes('wind')) return 'bi-wind';
  return 'bi-sun';
}

function escapeHtml(text) {
  const map = {
    '&': '&',
    '<': '<',
    '>': '>',
    '"': '"',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, m => map[m]);
}

// ========================================
// UI Helpers
// ========================================

function showLoading(show) {
  const spinner = document.getElementById('loading-spinner');
  const planDisplay = document.getElementById('plan-display');
  const planActions = document.getElementById('plan-actions');
  const noPlanMsg = document.getElementById('no-plan-msg');

  if (spinner) spinner.style.display = show ? 'block' : 'none';
  if (planDisplay) planDisplay.style.display = show ? 'none' : 'block';
  if (planActions) planActions.style.display = show ? 'none' : 'flex';
  if (noPlanMsg && window.tripState.savedCount === 0) {
    noPlanMsg.style.display = show ? 'none' : 'block';
  }
}

function showNotification(message, type = 'info') {
  const infoEl = document.getElementById('plans-info');
  if (!infoEl) return;

  const colors = {
    'error': 'rgba(239, 68, 68, 1)',
    'warning': 'rgba(245, 158, 11, 1)',
    'success': 'rgba(16, 185, 129, 1)',
    'info': 'rgba(102, 126, 234, 1)',
    'muted': 'rgba(255, 255, 255, 0.7)'
  };

  infoEl.textContent = message;
  infoEl.style.color = colors[type] || colors['info'];
  infoEl.style.fontWeight = type === 'success' || type === 'error' ? '600' : '500';
  
  console.log(`[${type.toUpperCase()}] ${message}`);
}

function updateButtonStates() {
  const state = window.tripState;
  const generateBtn = document.getElementById('generate-btn');
  const saveBtn = document.getElementById('save-btn');

  // Only ONE button enabled at a time, never both:
  // - No generated plan → generate=enabled, save=disabled
  // - Has unsaved generated plan → generate=disabled, save=enabled
  // - At max plans or processing → both disabled
  const isProcessing = state.isGenerating || state.isSaving || state.isLoadingPlan;
  const atMaxPlans = state.savedCount >= state.maxPlans;
  const hasUnsavedPlan = !!state.currentPlan;

  if (generateBtn) {
    generateBtn.disabled = isProcessing || atMaxPlans || hasUnsavedPlan;
  }

  if (saveBtn) {
    saveBtn.disabled = isProcessing || atMaxPlans || !hasUnsavedPlan;
  }
}

// ========================================
// Card Toggle
// ========================================

window.togglePlanCard = function(card) {
  if (!card) return;

  const allCards = document.querySelectorAll('.plan-card');
  allCards.forEach(c => {
    if (c !== card) c.classList.remove('expanded');
  });

  card.classList.toggle('expanded');

  // If the card is expanded, render full plan content (once). 
  if (!card.classList.contains('expanded')) return;

  var bodyEl = card.querySelector('.plan-card-body');
  if (!bodyEl) return;

  // Prevent re-render on every click
  if (bodyEl.getAttribute('data-rendered') === 'true') return;

  var planJsonRaw = card.getAttribute('data-plan-json');
  if (!planJsonRaw) {
    bodyEl.setAttribute('data-rendered', 'true');
    return;
  }

  // Thymeleaf may output either a JSON object string or something like [object Object].
  // We only attempt JSON.parse if it looks like JSON.
  var planObj = null;
  try {
    var trimmed = String(planJsonRaw).trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      planObj = JSON.parse(trimmed);
    }
  } catch (e) {
    planObj = null;
  }

  if (planObj && typeof planObj === 'object') {
    // renderPlanHTML expects a plan object
    bodyEl.innerHTML = renderPlanHTML(planObj);
  }

  bodyEl.setAttribute('data-rendered', 'true');
};

// ========================================
// Page Initialization
// ========================================

document.addEventListener('DOMContentLoaded', function() {
  console.log('🎯 Initializing trip details page...');
  
  const state = window.tripState;
  const generateBtn = document.getElementById('generate-btn');
  const saveBtn = document.getElementById('save-btn');
  const prefsInput = document.getElementById('user-preferences');

  if (!generateBtn || !saveBtn) {
    console.error('❌ Required buttons not found in DOM');
    return;
  }

  // Initialize button states
  updateButtonStates();

  if (state.savedCount >= state.maxPlans) {
    showNotification(`✓ Maximum ${state.maxPlans} plans saved for this trip`, 'muted');
  } else {
    showNotification(`Plan ${state.savedCount + 1} of ${state.maxPlans}`, 'info');
  }

  // Add event listeners for saved plan buttons (rendered by Thymeleaf with data-plan-id)
  document.querySelectorAll('.saved-plan-btn').forEach(btn => {
    btn.addEventListener('click', function(e) {
      e.preventDefault();
      const planId = this.dataset.planId;
      const planName = this.dataset.planName;
      if (planId) {
        window.loadSavedPlan(planId, planName);
      }
    });
  });

  // Add event listeners
  generateBtn.addEventListener('click', generatePlan);
  saveBtn.addEventListener('click', savePlan);

  if (prefsInput) {
    prefsInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter' && e.ctrlKey) {
        generatePlan();
      }
    });
  }

  console.log('✅ Page initialized successfully');
});