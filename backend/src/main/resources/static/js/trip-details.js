// trip-details.js — legacy handler (kept for backward compatibility)
//
// trip-details.html loads BOTH:
// - trip-details-v2.js (active)
// - trip-details.js (this file)
//
// When v2 is active, this legacy script MUST NOT define/override window.generatePlan/window.savePlan,
// otherwise inline onclick handlers may call legacy functions with stale/undefined state.

(function () {
  try {
    // If v2 is active, do nothing.
    if (typeof window.tripState !== 'undefined') {
      console.warn('trip-details.js (legacy) disabled because trip-details-v2.js is active.');
      return;
    }

    // ------------------------------
    // Legacy fallback (only used if v2 is not present)
    // ------------------------------

    console.warn('trip-details.js legacy fallback enabled (trip-details-v2.js not detected).');

    // ========== Global State ==========
    window.tripId = window.tripId || 0;
    window.savedCount = window.savedCount || 0;
    window.currentPlan = window.currentPlan || null;
    window.isGenerated = window.isGenerated || false;

    window.togglePlanCard = function (card) {
      if (!card) return;
      var allCards = document.querySelectorAll('.plan-card');
      for (var i = 0; i < allCards.length; i++) {
        if (allCards[i] !== card) {
          allCards[i].classList.remove('expanded');
        }
      }
      card.classList.toggle('expanded');
    };

    function getWeatherIcon(condition) {
      if (!condition) return 'bi-sun';
      var c = String(condition).toLowerCase();
      if (c.indexOf('sunny') !== -1 || c.indexOf('clear') !== -1) return 'bi-sun';
      if (c.indexOf('cloud') !== -1 || c.indexOf('overcast') !== -1) return 'bi-cloud';
      if (c.indexOf('rain') !== -1) return 'bi-rain';
      if (c.indexOf('snow') !== -1) return 'bi-snow';
      if (c.indexOf('storm') !== -1 || c.indexOf('thunder') !== -1) return 'bi-lightning';
      if (c.indexOf('humid') !== -1) return 'bi-droplet';
      if (c.indexOf('fog') !== -1 || c.indexOf('mist') !== -1) return 'bi-cloud-fog';
      if (c.indexOf('wind') !== -1) return 'bi-wind';
      return 'bi-sun';
    }

    function displayPlan(plan) {
      var noPlanEl = document.getElementById('no-plan-msg');
      if (noPlanEl) noPlanEl.style.display = 'none';
      var planActionsEl = document.getElementById('plan-actions');
      if (planActionsEl) planActionsEl.style.display = 'none';

      var html = '';
      if (plan.summary) {
        html += '<p class="plan-summary">' + plan.summary + '</p>';
      }

      html += '<div class="plan-meta">';
      if (plan.durationDays) {
        html += '<div class="plan-meta-item"><i class="bi bi-clock" style="color: var(--primary-solid);"></i> ' + plan.durationDays + ' days</div>';
      }
      if (plan.budget != null && !isNaN(Number(plan.budget))) {
        html += '<div class="plan-meta-item"><i class="bi bi-currency-rupee" style="color: var(--success);"></i> \u20B9' + plan.budget + '</div>';
      }
      if (plan.overallWeather) {
        var w = plan.overallWeather;
        var weatherIcon = getWeatherIcon(w.condition);
        html += '<div class="plan-meta-item"><i class="bi ' + weatherIcon + '" style="color: var(--primary-solid);"></i> ' + (w.condition || 'Pleasant') + ' (' + (w.temperatureC || 25) + '\u00B0C)</div>';
      }
      html += '</div>';

      if (plan.budgetBreakdown) {
        html += '<div class="plan-section">';
        html += '<h6>Budget Breakdown</h6>';
        html += '<div class="budget-grid">';
        html += '<div class="budget-item"><div class="budget-item-label">Accommodation</div><div class="budget-item-value">\u20B9' + (plan.budgetBreakdown.accommodation || 0) + '</div></div>';
        html += '<div class="budget-item"><div class="budget-item-label">Food</div><div class="budget-item-value">\u20B9' + (plan.budgetBreakdown.food || 0) + '</div></div>';
        html += '<div class="budget-item"><div class="budget-item-label">Transport</div><div class="budget-item-value">\u20B9' + (plan.budgetBreakdown.transport || 0) + '</div></div>';
        html += '<div class="budget-item"><div class="budget-item-label">Activities</div><div class="budget-item-value">\u20B9' + (plan.budgetBreakdown.activities || 0) + '</div></div>';
        html += '<div class="budget-item"><div class="budget-item-label">Miscellaneous</div><div class="budget-item-value">\u20B9' + (plan.budgetBreakdown.miscellaneous || 0) + '</div></div>';
        html += '</div>';
        html += '</div>';
      }

      if (plan.itinerary && plan.itinerary.length) {
        html += '<div class="plan-section">';
        html += '<h6>Daily Itinerary</h6>';
        plan.itinerary.forEach(function (day) {
          html += '<div class="itinerary-day">';
          html += '<div class="itinerary-day-header"><span>' + day.day + '</span>';
          if (day.theme) {
            html += '<span class="itinerary-theme"> - ' + day.theme + '</span>';
          }
          if (day.weather) {
            var dw = day.weather;
            var dayWeatherIcon = getWeatherIcon(dw.condition);
            html += ' <span class="badge badge-secondary" style="background:rgba(102,126,234,0.15);color:var(--primary-solid);padding:2px 8px;border-radius:10px;font-size:0.7rem;margin-left:0.5rem;">';
            html += '<i class="bi ' + dayWeatherIcon + '"></i> ' + (dw.condition || 'Pleasant') + ' ' + (dw.temperatureC || 25) + '\u00B0C';
            html += '</span>';
          }
          html += '</div>';

          html += '</div>';
        });
        html += '</div>';
      }

      if (plan.travelTips && plan.travelTips.length) {
        html += '<div class="plan-section">';
        html += '<h6>Travel Tips</h6>';
        html += '<ul>';
        plan.travelTips.forEach(function (tip) {
          html += '<li>' + tip + '</li>';
        });
        html += '</ul>';
        html += '</div>';
      }

      var planContentEl = document.getElementById('plan-content');
      if (planContentEl) planContentEl.innerHTML = html;
      var planDisplayEl = document.getElementById('plan-display');
      if (planDisplayEl) planDisplayEl.style.display = 'block';
    }

    window.generatePlan = function () {
      var nextPlanNum = window.savedCount + 1;
      if (nextPlanNum > 3) return;
      var tripId = window.tripId || 0;
      if (!tripId) {
        console.error('Trip ID missing');
        return;
      }

      var preferences = document.getElementById('user-preferences') ? document.getElementById('user-preferences').value.trim() : '';

      showLoading(true);
      if (document.getElementById('plans-info')) document.getElementById('plans-info').textContent = 'Generating Plan ' + nextPlanNum + '...';

      var url = '/api/trips/' + tripId + '/itinerary/plan/' + nextPlanNum;
      if (preferences) url += '?preferences=' + encodeURIComponent(preferences);

      fetch(url)
        .then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .then(function (data) {
          showLoading(false);
          if (!data || !data.plan) throw new Error('No plan returned');
          window.currentPlan = typeof data.plan === 'string' ? JSON.parse(data.plan) : data.plan;
          window.isGenerated = true;
          displayPlan(window.currentPlan);
          document.getElementById('plan-actions').style.display = 'flex';
          document.getElementById('generate-btn').disabled = true;
          document.getElementById('save-btn').disabled = false;
        })
        .catch(function (err) {
          showLoading(false);
          console.error(err);
        });
    };

    window.savePlan = function () {
      if (!window.currentPlan) return;
      var tripId = window.tripId || 0;
      if (!tripId) return;

      var payload = window.currentPlan;
      fetch('/api/trips/' + tripId + '/itinerary/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload)
      })
        .then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .then(function () {
          window.savedCount++;
          window.currentPlan = null;
          setTimeout(function () { window.location.reload(); }, 1000);
        })
        .catch(function (err) {
          console.error(err);
        });
    };

    function showLoading(show) {
      var loadingEl = document.getElementById('loading-spinner');
      if (loadingEl) loadingEl.style.display = show ? 'block' : 'none';
      var planDisplayEl = document.getElementById('plan-display');
      if (planDisplayEl) planDisplayEl.style.display = 'none';
    }

    // Legacy DOM init (minimal)
    document.addEventListener('DOMContentLoaded', function () {
      // If metadata exists, use it.
      var metadataEl = document.getElementById('trip-metadata');
      if (metadataEl) {
        var tid = Number(metadataEl.getAttribute('data-trip-id'));
        if (!isNaN(tid) && tid > 0) window.tripId = tid;
        window.savedCount = Number(metadataEl.getAttribute('data-saved-count')) || 0;
      }

      var generateBtn = document.getElementById('generate-btn');
      var saveBtn = document.getElementById('save-btn');
      if (generateBtn && saveBtn) {
        if (window.savedCount >= 3) {
          generateBtn.disabled = true;
          saveBtn.disabled = true;
        } else {
          generateBtn.disabled = false;
          saveBtn.disabled = true;
        }
      }
    });
  } catch (e) {
    console.error('trip-details.js legacy error:', e);
  }
})();

