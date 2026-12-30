export type AppModule = 'finanzas' | 'habitos' | 'comidas' | 'memos' | 'medicamentos'

type Table<Row, Insert, Update> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

export type Database = {
  public: {
    Tables: {
      households: Table<
        { id: string; invite_code: string; created_by: string; created_at: string },
        { id?: string; invite_code: string; created_by: string; created_at?: string },
        { invite_code?: string }
      >
      profiles: Table<
        {
          id: string
          household_id: string | null
          display_name: string
          created_at: string
        },
        {
          id: string
          household_id?: string | null
          display_name: string
          created_at?: string
        },
        { household_id?: string | null; display_name?: string }
      >
      base_salaries: Table<
        {
          id: string
          user_id: string
          amount: number
          effective_from: string
          label: string | null
          created_at: string
        },
        {
          id?: string
          user_id: string
          amount: number
          effective_from: string
          label?: string | null
          created_at?: string
        },
        { amount?: number; effective_from?: string; label?: string | null }
      >
      household_split_settings: Table<
        {
          id: string
          household_id: string
          mode: string
          percent_by_user: Record<string, number> | null
          effective_from: string
          created_by: string
          created_at: string
        },
        {
          id?: string
          household_id: string
          mode: string
          percent_by_user?: Record<string, number> | null
          effective_from: string
          created_by: string
          created_at?: string
        },
        { mode?: string; percent_by_user?: Record<string, number> | null; created_by?: string }
      >
      split_notices: Table<
        {
          id: string
          recipient_id: string
          effective_from: string
          recipient_percent: number
          partner_percent: number
          created_at: string
        },
        {
          id?: string
          recipient_id: string
          effective_from: string
          recipient_percent: number
          partner_percent: number
          created_at?: string
        },
        { recipient_percent?: number; partner_percent?: number }
      >
      income_extras: Table<
        {
          id: string
          user_id: string
          household_id: string
          amount: number
          label: string
          received_on: string
          notes: string | null
          mp_operation_id: string | null
          created_at: string
        },
        {
          id?: string
          user_id: string
          household_id: string
          amount: number
          label: string
          received_on: string
          notes?: string | null
          mp_operation_id?: string | null
          created_at?: string
        },
        { label?: string; amount?: number; notes?: string | null; mp_operation_id?: string | null }
      >
      categories: Table<
        {
          id: string
          household_id: string
          name: string
          emoji: string
          icon: string
          created_at: string
        },
        {
          id?: string
          household_id: string
          name: string
          emoji: string
          icon: string
          created_at?: string
        },
        { name?: string; emoji?: string; icon?: string }
      >
      expenses: Table<
        {
          id: string
          household_id: string
          owner_id: string
          payer_id: string
          category_id: string | null
          title: string | null
          amount: number
          spent_on: string
          period: string
          is_shared: boolean
          paid_from_bag: boolean
          notes: string | null
          mp_operation_id: string | null
          created_at: string
        },
        {
          id?: string
          household_id: string
          owner_id: string
          payer_id: string
          category_id?: string | null
          title?: string | null
          amount: number
          spent_on: string
          period?: string
          is_shared: boolean
          paid_from_bag?: boolean
          notes?: string | null
          mp_operation_id?: string | null
          created_at?: string
        },
        {
          title?: string | null
          amount?: number
          spent_on?: string
          period?: string
          payer_id?: string
          category_id?: string | null
          is_shared?: boolean
          paid_from_bag?: boolean
          notes?: string | null
          mp_operation_id?: string | null
        }
      >
      savings: Table<
        {
          id: string
          household_id: string
          name: string
          emoji: string
          icon: string
          target_amount: number | null
          target_date: string | null
          is_shared: boolean
          owner_id: string | null
          archived_at: string | null
          created_at: string
        },
        {
          id?: string
          household_id: string
          name: string
          emoji: string
          icon: string
          target_amount?: number | null
          target_date?: string | null
          is_shared: boolean
          owner_id?: string | null
          archived_at?: string | null
          created_at?: string
        },
        {
          name?: string
          emoji?: string
          icon?: string
          target_amount?: number | null
          target_date?: string | null
          archived_at?: string | null
        }
      >
      saving_opening_balances: Table<
        {
          saving_id: string
          user_id: string
          amount: number
        },
        {
          saving_id: string
          user_id: string
          amount: number
        },
        { amount?: number }
      >
      saving_moves: Table<
        {
          id: string
          saving_id: string
          household_id: string
          user_id: string
          kind: 'aporte' | 'retiro'
          amount: number
          spent_on: string
          period: string
          title: string | null
          notes: string | null
          created_at: string
        },
        {
          id?: string
          saving_id: string
          household_id: string
          user_id: string
          kind: 'aporte' | 'retiro'
          amount: number
          spent_on: string
          period?: string
          title?: string | null
          notes?: string | null
          created_at?: string
        },
        {
          saving_id?: string
          amount?: number
          spent_on?: string
          period?: string
          title?: string | null
          notes?: string | null
        }
      >
      fixed_expenses: Table<
        {
          id: string
          household_id: string
          owner_id: string | null
          category_id: string | null
          title: string
          emoji: string
          icon: string
          expected_amount: number
          due_day: number
          is_shared: boolean
          remind_days_before: number
          remind: boolean
          paused_at: string | null
          notes: string | null
          mp_source: 'credito_mp' | null
          installment_count: number | null
          first_month: string | null
          total_amount: number | null
          installment_closed_from: number | null
          installment_payoff_prior_paid: boolean | null
          updated_at: string | null
          updated_by: string | null
          created_at: string
        },
        {
          id?: string
          household_id: string
          owner_id: string | null
          category_id?: string | null
          title: string
          emoji: string
          icon: string
          expected_amount: number
          due_day: number
          is_shared: boolean
          remind_days_before?: number
          remind?: boolean
          paused_at?: string | null
          notes?: string | null
          mp_source?: 'credito_mp' | null
          installment_count?: number | null
          first_month?: string | null
          total_amount?: number | null
          installment_closed_from?: number | null
          installment_payoff_prior_paid?: boolean | null
          created_at?: string
        },
        {
          title?: string
          emoji?: string
          icon?: string
          owner_id?: string | null
          category_id?: string | null
          expected_amount?: number
          due_day?: number
          is_shared?: boolean
          remind_days_before?: number
          remind?: boolean
          paused_at?: string | null
          notes?: string | null
          installment_count?: number | null
          first_month?: string | null
          total_amount?: number | null
          installment_closed_from?: number | null
          installment_payoff_prior_paid?: boolean | null
          updated_by?: string | null
        }
      >
      fixed_expense_amounts: Table<
        {
          id: string
          fixed_expense_id: string
          amount: number
          effective_from: string
          created_by: string
          created_at: string
        },
        {
          id?: string
          fixed_expense_id: string
          amount: number
          effective_from: string
          created_by: string
          created_at?: string
        },
        { amount?: number; created_by?: string }
      >
      fixed_expense_month_clears: Table<
        {
          fixed_expense_id: string
          month: string
          cleared_by: string
          cleared_at: string
        },
        {
          fixed_expense_id: string
          month: string
          cleared_by: string
          cleared_at?: string
        },
        never
      >
      plan_items: Table<
        {
          id: string
          household_id: string
          title: string
          amount: number
          note: string | null
          tag: string | null
          is_private: boolean
          owner_id: string | null
          chosen: boolean
          expense_id: string | null
          created_by: string
          created_at: string
          updated_at: string
          updated_by: string | null
        },
        {
          id?: string
          household_id: string
          title: string
          amount: number
          note?: string | null
          tag?: string | null
          is_private?: boolean
          owner_id?: string | null
          chosen?: boolean
          expense_id?: string | null
          created_by: string
          created_at?: string
          updated_at?: string
          updated_by?: string | null
        },
        {
          title?: string
          amount?: number
          note?: string | null
          tag?: string | null
          chosen?: boolean
          expense_id?: string | null
          updated_by?: string | null
        }
      >
      reminder_preferences: Table<
        {
          user_id: string
          enabled: boolean
          first_time: string
          second_time: string
          ask_times: string[]
          due_lead_days: number
          notify_shared: boolean
          sunday_summary: boolean
          silence_enabled: boolean
          budget_enabled: boolean
          push_enabled: boolean
          reviewed_on: string | null
          hidden_until: string | null
          updated_at: string
        },
        {
          user_id: string
          enabled?: boolean
          first_time?: string
          second_time?: string
          ask_times?: string[]
          due_lead_days?: number
          notify_shared?: boolean
          sunday_summary?: boolean
          silence_enabled?: boolean
          budget_enabled?: boolean
          push_enabled?: boolean
          reviewed_on?: string | null
          hidden_until?: string | null
          updated_at?: string
        },
        {
          enabled?: boolean
          first_time?: string
          second_time?: string
          ask_times?: string[]
          due_lead_days?: number
          notify_shared?: boolean
          sunday_summary?: boolean
          silence_enabled?: boolean
          budget_enabled?: boolean
          push_enabled?: boolean
          reviewed_on?: string | null
          hidden_until?: string | null
          updated_at?: string
        }
      >
      category_budgets: Table<
        {
          id: string
          user_id: string
          category_id: string
          amount: number | null
          effective_from: string
          created_at: string
        },
        {
          id?: string
          user_id: string
          category_id: string
          amount?: number | null
          effective_from: string
          created_at?: string
        },
        { amount?: number | null; effective_from?: string }
      >
      monthly_saving_goals: Table<
        {
          user_id: string
          enabled: boolean
          mode: 'percent' | 'fixed'
          value: number
          updated_at: string
        },
        {
          user_id: string
          enabled?: boolean
          mode?: 'percent' | 'fixed'
          value?: number
          updated_at?: string
        },
        {
          enabled?: boolean
          mode?: 'percent' | 'fixed'
          value?: number
          updated_at?: string
        }
      >
      daily_statuses: Table<
        {
          user_id: string
          day: string
          kind: 'logged' | 'clear'
          updated_at: string
        },
        {
          user_id: string
          day: string
          kind: 'logged' | 'clear'
          updated_at?: string
        },
        {
          kind?: 'logged' | 'clear'
          updated_at?: string
        }
      >
      fixed_payments: Table<
        {
          id: string
          fixed_expense_id: string
          month: string
          paid_on: string
          payer_id: string
          amount: number
          expense_id: string | null
        },
        {
          id?: string
          fixed_expense_id: string
          month: string
          paid_on: string
          payer_id: string
          amount: number
          expense_id?: string | null
        },
        { paid_on?: string; amount?: number }
      >
      settlements: Table<
        {
          id: string
          household_id: string
          month: string
          debtor_id: string
          creditor_id: string
          amount: number
          expected_amount: number | null
          settled_by: string
          settled_at: string
        },
        {
          id?: string
          household_id: string
          month: string
          debtor_id: string
          creditor_id: string
          amount: number
          expected_amount?: number | null
          settled_by: string
          settled_at?: string
        },
        { amount?: number; expected_amount?: number | null }
      >
      push_subscriptions: Table<
        {
          id: string
          user_id: string
          endpoint: string
          p256dh: string
          auth_key: string
          daily_enabled: boolean
          dues_enabled: boolean
          user_agent: string | null
          created_at: string
          updated_at: string
        },
        {
          id?: string
          user_id: string
          endpoint: string
          p256dh: string
          auth_key: string
          daily_enabled?: boolean
          dues_enabled?: boolean
          user_agent?: string | null
          created_at?: string
          updated_at?: string
        },
        {
          daily_enabled?: boolean
          dues_enabled?: boolean
          p256dh?: string
          auth_key?: string
          user_agent?: string | null
          updated_at?: string
        }
      >
      scheduled_reminders: Table<
        {
          id: string
          user_id: string
          module: string
          title: string
          body: string | null
          local_time: string | null
          fire_at: string | null
          timezone: string
          days_of_week: number[] | null
          starts_on: string | null
          ends_on: string | null
          active: boolean
          ref_table: string | null
          ref_id: string | null
          meal_type: string | null
          last_sent_at: string | null
          created_at: string
          updated_at: string
        },
        {
          id?: string
          user_id: string
          module: string
          title: string
          body?: string | null
          local_time?: string | null
          fire_at?: string | null
          timezone?: string
          days_of_week?: number[] | null
          starts_on?: string | null
          ends_on?: string | null
          active?: boolean
          ref_table?: string | null
          ref_id?: string | null
          meal_type?: string | null
          last_sent_at?: string | null
          created_at?: string
          updated_at?: string
        },
        {
          title?: string
          body?: string | null
          local_time?: string | null
          fire_at?: string | null
          timezone?: string
          days_of_week?: number[] | null
          starts_on?: string | null
          ends_on?: string | null
          active?: boolean
          ref_table?: string | null
          ref_id?: string | null
          meal_type?: string | null
          last_sent_at?: string | null
          updated_at?: string
        }
      >
      medications: Table<
        {
          id: string
          user_id: string
          name: string
          dose_notes: string | null
          archived_at: string | null
          stock_qty: number | null
          units_per_dose: number
          created_at: string
          updated_at: string
        },
        {
          id?: string
          user_id: string
          name: string
          dose_notes?: string | null
          archived_at?: string | null
          stock_qty?: number | null
          units_per_dose?: number
          created_at?: string
          updated_at?: string
        },
        {
          name?: string
          dose_notes?: string | null
          archived_at?: string | null
          stock_qty?: number | null
          units_per_dose?: number
          updated_at?: string
        }
      >
      medication_periods: Table<
        {
          id: string
          medication_id: string
          user_id: string
          starts_on: string
          ends_on: string | null
          started_at: string
          ended_at: string | null
          created_at: string
        },
        {
          id?: string
          medication_id: string
          user_id: string
          starts_on: string
          ends_on?: string | null
          started_at?: string
          ended_at?: string | null
          created_at?: string
        },
        { starts_on?: string; ends_on?: string | null; started_at?: string; ended_at?: string | null }
      >
      medication_schedules: Table<
        {
          id: string
          medication_id: string
          user_id: string
          local_time: string
          created_at: string
        },
        {
          id?: string
          medication_id: string
          user_id: string
          local_time: string
          created_at?: string
        },
        { local_time?: string }
      >
      medication_doses: Table<
        {
          id: string
          medication_id: string
          user_id: string
          dose_on: string
          scheduled_time: string
          status: 'taken' | 'skipped'
          recorded_at: string
          name_snapshot: string
          dose_snapshot: string | null
          units_deducted: number
        },
        {
          id?: string
          medication_id: string
          user_id: string
          dose_on: string
          scheduled_time: string
          status: 'taken' | 'skipped'
          recorded_at?: string
          name_snapshot: string
          dose_snapshot?: string | null
          units_deducted?: number
        },
        {
          status?: 'taken' | 'skipped'
          recorded_at?: string
          name_snapshot?: string
          dose_snapshot?: string | null
          units_deducted?: number
        }
      >
      medication_stock_moves: Table<
        {
          id: string
          user_id: string
          medication_id: string
          kind: 'sumar' | 'ajustar' | 'dejar_de_registrar' | 'toma' | 'desmarcar'
          delta: number | null
          stock_before: number | null
          stock_after: number | null
          dose_id: string | null
          created_at: string
        },
        {
          id?: string
          user_id: string
          medication_id: string
          kind: 'sumar' | 'ajustar' | 'dejar_de_registrar' | 'toma' | 'desmarcar'
          delta?: number | null
          stock_before?: number | null
          stock_after?: number | null
          dose_id?: string | null
          created_at?: string
        },
        {
          kind?: 'sumar' | 'ajustar' | 'dejar_de_registrar' | 'toma' | 'desmarcar'
          delta?: number | null
          stock_before?: number | null
          stock_after?: number | null
          dose_id?: string | null
        }
      >
      module_notification_prefs: Table<
        { user_id: string; module: string; enabled: boolean; updated_at: string },
        { user_id: string; module: string; enabled?: boolean; updated_at?: string },
        { enabled?: boolean; updated_at?: string }
      >
      medication_push_sends: Table<
        { user_id: string; dose_on: string; scheduled_time: string; sent_at: string },
        { user_id: string; dose_on: string; scheduled_time: string; sent_at?: string },
        { sent_at?: string }
      >
      medication_stock_push_sends: Table<
        {
          user_id: string
          medication_id: string
          kind: 'low_stock' | 'out_of_stock'
          sent_at: string
        },
        {
          user_id: string
          medication_id: string
          kind: 'low_stock' | 'out_of_stock'
          sent_at?: string
        },
        { sent_at?: string }
      >
      finance_push_sends: Table<
        {
          user_id: string
          kind: 'daily' | 'dues' | 'silence' | 'budget_80' | 'budget_100'
          send_key: string
          sent_at: string
        },
        {
          user_id: string
          kind: 'daily' | 'dues' | 'silence' | 'budget_80' | 'budget_100'
          send_key: string
          sent_at?: string
        },
        { sent_at?: string }
      >
      user_modules: Table<
        { user_id: string; module: AppModule; enabled: boolean; updated_at: string },
        { user_id: string; module: AppModule; enabled?: boolean; updated_at?: string },
        { enabled?: boolean; updated_at?: string }
      >
      memos: Table<
        {
          id: string
          owner_id: string
          household_id: string
          text: string
          done: boolean
          shared: boolean
          created_at: string
          updated_at: string
          done_at: string | null
          archived_at: string | null
        },
        {
          id?: string
          owner_id: string
          household_id: string
          text: string
          done?: boolean
          shared?: boolean
          created_at?: string
          updated_at?: string
          done_at?: string | null
          archived_at?: string | null
        },
        {
          text?: string
          done?: boolean
          shared?: boolean
          updated_at?: string
          done_at?: string | null
          archived_at?: string | null
        }
      >
      memo_labels: Table<
        {
          id: string
          household_id: string
          name: string
          color: 'menta' | 'agua' | 'durazno' | 'lila' | 'avellana'
          created_at: string
        },
        {
          id?: string
          household_id: string
          name: string
          color: 'menta' | 'agua' | 'durazno' | 'lila' | 'avellana'
          created_at?: string
        },
        { name?: string; color?: 'menta' | 'agua' | 'durazno' | 'lila' | 'avellana' }
      >
      memo_label_links: Table<
        {
          memo_id: string
          label_id: string
          created_at: string
        },
        {
          memo_id: string
          label_id: string
          created_at?: string
        },
        { created_at?: string }
      >
      habits: Table<
        {
          id: string
          owner_id: string
          name: string
          icon_name: string
          days_of_week: number[]
          archived: boolean
          source: 'comidas' | null
          created_at: string
          updated_at: string
        },
        {
          id?: string
          owner_id: string
          name: string
          icon_name?: string
          days_of_week: number[]
          archived?: boolean
          source?: 'comidas' | null
          created_at?: string
          updated_at?: string
        },
        {
          name?: string
          icon_name?: string
          days_of_week?: number[]
          archived?: boolean
          source?: 'comidas' | null
          updated_at?: string
        }
      >
      habit_checks: Table<
        { habit_id: string; day: string; done_at: string },
        { habit_id: string; day: string; done_at?: string },
        { done_at?: string }
      >
      nutrition_goals: Table<
        {
          owner_id: string
          protein_g: number | null
          carbs_g: number | null
          fat_g: number | null
          kcal: number | null
          updated_at: string
        },
        {
          owner_id: string
          protein_g?: number | null
          carbs_g?: number | null
          fat_g?: number | null
          kcal?: number | null
          updated_at?: string
        },
        {
          protein_g?: number | null
          carbs_g?: number | null
          fat_g?: number | null
          kcal?: number | null
          updated_at?: string
        }
      >
      meals: Table<
        {
          id: string
          owner_id: string
          eaten_on: string
          meal_type: string
          name: string
          protein_g: number | null
          carbs_g: number | null
          fat_g: number | null
          kcal: number | null
          portion_label: string | null
          portion_qty: number | null
          portion_grams: number | null
          food_source: string | null
          food_ref: string | null
          brand: string | null
          created_at: string
          updated_at: string
        },
        {
          id?: string
          owner_id: string
          eaten_on: string
          meal_type: string
          name: string
          protein_g?: number | null
          carbs_g?: number | null
          fat_g?: number | null
          kcal?: number | null
          portion_label?: string | null
          portion_qty?: number | null
          portion_grams?: number | null
          food_source?: string | null
          food_ref?: string | null
          brand?: string | null
          created_at?: string
          updated_at?: string
        },
        {
          eaten_on?: string
          meal_type?: string
          name?: string
          protein_g?: number | null
          carbs_g?: number | null
          fat_g?: number | null
          kcal?: number | null
          portion_label?: string | null
          portion_qty?: number | null
          portion_grams?: number | null
          food_source?: string | null
          food_ref?: string | null
          brand?: string | null
          updated_at?: string
        }
      >
      saved_foods: Table<
        {
          id: string
          owner_id: string
          name: string
          protein_g: number | null
          carbs_g: number | null
          fat_g: number | null
          kcal: number | null
          portion_label: string | null
          portion_qty: number | null
          portion_grams: number | null
          food_source: string | null
          food_ref: string | null
          brand: string | null
          protein_per_100g: number | null
          carbs_per_100g: number | null
          fat_per_100g: number | null
          kcal_per_100g: number | null
          portions: unknown
          is_favorite: boolean
        },
        {
          id?: string
          owner_id: string
          name: string
          protein_g?: number | null
          carbs_g?: number | null
          fat_g?: number | null
          kcal?: number | null
          portion_label?: string | null
          portion_qty?: number | null
          portion_grams?: number | null
          food_source?: string | null
          food_ref?: string | null
          brand?: string | null
          protein_per_100g?: number | null
          carbs_per_100g?: number | null
          fat_per_100g?: number | null
          kcal_per_100g?: number | null
          portions?: unknown
          is_favorite?: boolean
        },
        {
          name?: string
          protein_g?: number | null
          carbs_g?: number | null
          fat_g?: number | null
          kcal?: number | null
          portion_label?: string | null
          portion_qty?: number | null
          portion_grams?: number | null
          food_source?: string | null
          food_ref?: string | null
          brand?: string | null
          protein_per_100g?: number | null
          carbs_per_100g?: number | null
          fat_per_100g?: number | null
          kcal_per_100g?: number | null
          portions?: unknown
          is_favorite?: boolean
        }
      >
      common_foods: Table<
        {
          id: string
          name: string
          search_name: string
          protein_per_100g: number | null
          carbs_per_100g: number | null
          fat_per_100g: number | null
          kcal_per_100g: number | null
          portions: unknown
          source: string
          created_at: string
        },
        {
          id?: string
          name: string
          search_name: string
          protein_per_100g?: number | null
          carbs_per_100g?: number | null
          fat_per_100g?: number | null
          kcal_per_100g?: number | null
          portions?: unknown
          source?: string
          created_at?: string
        },
        {
          name?: string
          search_name?: string
          protein_per_100g?: number | null
          carbs_per_100g?: number | null
          fat_per_100g?: number | null
          kcal_per_100g?: number | null
          portions?: unknown
          source?: string
        }
      >
      recipes: Table<
        {
          id: string
          household_id: string
          created_by: string
          updated_by: string | null
          name: string
          servings: number
          notes: string | null
          created_at: string
          updated_at: string
        },
        {
          id?: string
          household_id: string
          created_by?: string
          updated_by?: string | null
          name: string
          servings?: number
          notes?: string | null
          created_at?: string
          updated_at?: string
        },
        {
          name?: string
          servings?: number
          notes?: string | null
          updated_by?: string | null
          updated_at?: string
        }
      >
      recipe_ingredients: Table<
        {
          id: string
          recipe_id: string
          name: string
          grams: number
          protein_g: number | null
          carbs_g: number | null
          fat_g: number | null
          kcal: number | null
          food_source: string | null
          food_ref: string | null
          brand: string | null
          position: number
          created_at: string
        },
        {
          id?: string
          recipe_id: string
          name: string
          grams: number
          protein_g?: number | null
          carbs_g?: number | null
          fat_g?: number | null
          kcal?: number | null
          food_source?: string | null
          food_ref?: string | null
          brand?: string | null
          position?: number
          created_at?: string
        },
        {
          name?: string
          grams?: number
          protein_g?: number | null
          carbs_g?: number | null
          fat_g?: number | null
          kcal?: number | null
          food_source?: string | null
          food_ref?: string | null
          brand?: string | null
          position?: number
        }
      >
      transfers: Table<
        {
          id: string
          from_id: string
          to_id: string
          amount: number
          transferred_on: string
          period: string
          notes: string | null
          mp_operation_id: string | null
          settlement_id: string | null
          closed_at: string | null
          closed_settlement_id: string | null
          created_by: string
          created_at: string
          updated_at: string
        },
        {
          id?: string
          from_id: string
          to_id: string
          amount: number
          transferred_on: string
          period?: string
          notes?: string | null
          mp_operation_id?: string | null
          settlement_id?: string | null
          closed_at?: string | null
          closed_settlement_id?: string | null
          created_by?: string
          created_at?: string
          updated_at?: string
        },
        {
          amount?: number
          transferred_on?: string
          period?: string
          notes?: string | null
          mp_operation_id?: string | null
          settlement_id?: string | null
          closed_at?: string | null
          closed_settlement_id?: string | null
        }
      >
      mp_counterpart_aliases: Table<
        {
          owner_id: string
          normalized_name: string
          user_id: string | null
        },
        {
          owner_id: string
          normalized_name: string
          user_id?: string | null
        },
        { user_id?: string | null }
      >
      mp_merchant_prefs: Table<
        {
          owner_id: string
          merchant_key: string
          category_id: string | null
          is_shared: boolean
          title: string | null
        },
        {
          owner_id: string
          merchant_key: string
          category_id?: string | null
          is_shared?: boolean
          title?: string | null
        },
        { category_id?: string | null; is_shared?: boolean; title?: string | null }
      >
    }
    Views: Record<string, never>
    Functions: {
      create_household: { Args: Record<string, never>; Returns: string }
      join_household: { Args: { invite: string }; Returns: string }
      import_mp_movements: {
        Args: {
          rows: unknown
          aliases?: unknown
          merchant_prefs?: unknown
          create_credito_mp?: boolean
        }
        Returns: { inserted: number; skipped: number }
      }
      delete_movements: {
        Args: {
          p_month: string
          expense_ids?: string[]
          extra_ids?: string[]
          transfer_ids?: string[]
          saving_move_ids?: string[]
        }
        Returns: { deleted: number }
      }
      household_split_percents: {
        Args: { target_month: string }
        Returns: { user_id: string; percent: number }[]
      }
      household_split_is_even: {
        Args: { target_month: string }
        Returns: boolean
      }
      household_split_setting: {
        Args: { target_month: string }
        Returns: {
          mode: string
          percent_by_user: Record<string, number>
          effective_from: string | null
          created_by: string | null
        }[]
      }
      save_household_split_setting: {
        Args: { p_mode: string; p_my_percent?: number | null; p_effective_from?: string | null }
        Returns: Database['public']['Tables']['household_split_settings']['Row']
      }
      year_balance: {
        Args: { target_year: number }
        Returns: Record<string, unknown>
      }
      preview_salary_split: {
        Args: { new_amount: number; effective_from: string; replacing: boolean }
        Returns: {
          my_old_percent: number
          my_new_percent: number
          partner_old_percent: number
          partner_new_percent: number
          shared_total: number
        }[]
      }
      settle_shared_month: {
        Args: {
          p_month: string
          p_debtor: string
          p_creditor: string
          p_amount: number
          p_expense_amount: number
          p_expense_debtor: string | null
          p_register_transfer?: boolean
        }
        Returns: string
      }
      undo_shared_month: {
        Args: { p_settlement: string }
        Returns: undefined
      }
      reminders_due_at: {
        Args: { p_at?: string }
        Returns: Database['public']['Tables']['scheduled_reminders']['Row'][]
      }
      claim_due_reminders: {
        Args: { p_at?: string }
        Returns: Database['public']['Tables']['scheduled_reminders']['Row'][]
      }
      set_medication_dose_with_stock: {
        Args: {
          p_medication_id: string
          p_dose_on: string
          p_scheduled_time: string
          p_status: string | null
          p_name_snapshot: string
          p_dose_snapshot?: string | null
        }
        Returns: {
          dose_id: string | null
          medication_id: string
          dose_on: string
          scheduled_time: string
          status: string | null
          recorded_at: string | null
          name_snapshot: string | null
          dose_snapshot: string | null
          units_deducted: number
          stock_qty: number | null
        }[]
      }
      add_medication_stock: {
        Args: { p_medication_id: string; p_units: number }
        Returns: { medication_id: string; stock_qty: number; move_id: string }[]
      }
      adjust_medication_stock: {
        Args: { p_medication_id: string; p_units: number | null }
        Returns: { medication_id: string; stock_qty: number | null; move_id: string | null }[]
      }
      claim_medication_stock_pushes: {
        Args: { p_at?: string; p_lookback?: string }
        Returns: {
          user_id: string
          medication_id: string
          kind: string
          name: string
          stock_qty: number
          days_left: number | null
          estimated_on: string | null
        }[]
      }
      clear_fixed_amounts_for_month: {
        Args: { p_month: string }
        Returns: number
      }
      plan_partner_status: {
        Args: Record<string, never>
        Returns: string | null
      }
      category_usage: {
        Args: Record<string, never>
        Returns: { category_id: string; uses: number; has_links: boolean }[]
      }
      delete_category: {
        Args: { p_id: string; p_move_to: string | null }
        Returns: undefined
      }
    }
  }
}
