export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      banks: {
        Row: {
          code: string
          is_active: boolean
          name: string
          receipt_supported: boolean
          sort: number
        }
        ComputedFields: never
        Insert: {
          code: string
          is_active?: boolean
          name: string
          receipt_supported?: boolean
          sort?: number
        }
        Update: {
          code?: string
          is_active?: boolean
          name?: string
          receipt_supported?: boolean
          sort?: number
        }
        Relationships: []
      }
      budgets: {
        Row: {
          amount: number
          category_id: string
          created_at: string
          cycle_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          category_id: string
          created_at?: string
          cycle_id: string
          id?: string
          user_id: string
        }
        Update: {
          amount?: number
          category_id?: string
          created_at?: string
          cycle_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budgets_category_id_user_id_fkey"
            columns: ["category_id", "user_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "budgets_cycle_id_user_id_fkey"
            columns: ["cycle_id", "user_id"]
            isOneToOne: false
            referencedRelation: "cycle_category_spend"
            referencedColumns: ["cycle_id", "user_id"]
          },
          {
            foreignKeyName: "budgets_cycle_id_user_id_fkey"
            columns: ["cycle_id", "user_id"]
            isOneToOne: false
            referencedRelation: "cycles"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      categories: {
        Row: {
          active_from: string | null
          archived_at: string | null
          created_at: string
          default_wallet_id: string | null
          due_day: number | null
          id: string
          is_system: boolean
          kind: string
          name: string
          sort: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active_from?: string | null
          archived_at?: string | null
          created_at?: string
          default_wallet_id?: string | null
          due_day?: number | null
          id?: string
          is_system?: boolean
          kind: string
          name: string
          sort?: number
          user_id: string
        }
        Update: {
          active_from?: string | null
          archived_at?: string | null
          created_at?: string
          default_wallet_id?: string | null
          due_day?: number | null
          id?: string
          is_system?: boolean
          kind?: string
          name?: string
          sort?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_default_wallet_id_user_id_fkey"
            columns: ["default_wallet_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wallet_balances"
            referencedColumns: ["wallet_id", "user_id"]
          },
          {
            foreignKeyName: "categories_default_wallet_id_user_id_fkey"
            columns: ["default_wallet_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      connect_tokens: {
        Row: {
          created_at: string
          id: string
          label: string
          last_used_at: string | null
          revoked_at: string | null
          token_hash: string
          token_hint: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          last_used_at?: string | null
          revoked_at?: string | null
          token_hash: string
          token_hint?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          last_used_at?: string | null
          revoked_at?: string | null
          token_hash?: string
          token_hint?: string | null
          user_id?: string
        }
        Relationships: []
      }
      cycles: {
        Row: {
          created_at: string
          ends_on: string
          id: string
          is_early: boolean
          nominal_payday: string
          salary_amount: number | null
          salary_confirmed_at: string | null
          starts_on: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_on: string
          id?: string
          is_early?: boolean
          nominal_payday: string
          salary_amount?: number | null
          salary_confirmed_at?: string | null
          starts_on: string
          user_id: string
        }
        Update: {
          created_at?: string
          ends_on?: string
          id?: string
          is_early?: boolean
          nominal_payday?: string
          salary_amount?: number | null
          salary_confirmed_at?: string | null
          starts_on?: string
          user_id?: string
        }
        Relationships: []
      }
      drafts: {
        Row: {
          connect_token_id: string | null
          created_at: string
          dedupe_key: string
          id: string
          parse_status: string
          parsed: Json | null
          raw_text: string
          received_at: string
          ref: string | null
          rule_snapshot: Json | null
          rule_touched: boolean
          source_app: string | null
          status: string
          suggested_category_id: string | null
          suggested_wallet_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          connect_token_id?: string | null
          created_at?: string
          dedupe_key: string
          id?: string
          parse_status: string
          parsed?: Json | null
          raw_text: string
          received_at?: string
          ref?: string | null
          rule_snapshot?: Json | null
          rule_touched?: boolean
          source_app?: string | null
          status?: string
          suggested_category_id?: string | null
          suggested_wallet_id?: string | null
          user_id: string
        }
        Update: {
          connect_token_id?: string | null
          created_at?: string
          dedupe_key?: string
          id?: string
          parse_status?: string
          parsed?: Json | null
          raw_text?: string
          received_at?: string
          ref?: string | null
          rule_snapshot?: Json | null
          rule_touched?: boolean
          source_app?: string | null
          status?: string
          suggested_category_id?: string | null
          suggested_wallet_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "drafts_connect_token_id_user_id_fkey"
            columns: ["connect_token_id", "user_id"]
            isOneToOne: false
            referencedRelation: "connect_tokens"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "drafts_suggested_category_id_user_id_fkey"
            columns: ["suggested_category_id", "user_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "drafts_suggested_wallet_id_user_id_fkey"
            columns: ["suggested_wallet_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wallet_balances"
            referencedColumns: ["wallet_id", "user_id"]
          },
          {
            foreignKeyName: "drafts_suggested_wallet_id_user_id_fkey"
            columns: ["suggested_wallet_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      merchant_rules: {
        Row: {
          category_id: string
          confirm_count: number
          created_at: string
          display_name: string
          id: string
          last_confirmed_at: string
          merchant_key: string
          user_id: string
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          confirm_count?: number
          created_at?: string
          display_name: string
          id?: string
          last_confirmed_at?: string
          merchant_key: string
          user_id: string
          wallet_id: string
        }
        Update: {
          category_id?: string
          confirm_count?: number
          created_at?: string
          display_name?: string
          id?: string
          last_confirmed_at?: string
          merchant_key?: string
          user_id?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_rules_category_id_user_id_fkey"
            columns: ["category_id", "user_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "merchant_rules_wallet_id_user_id_fkey"
            columns: ["wallet_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wallet_balances"
            referencedColumns: ["wallet_id", "user_id"]
          },
          {
            foreignKeyName: "merchant_rules_wallet_id_user_id_fkey"
            columns: ["wallet_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      next_budgets: {
        Row: {
          amount: number
          category_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          category_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          category_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "next_budgets_category_id_user_id_fkey"
            columns: ["category_id", "user_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      payday_overrides: {
        Row: {
          created_at: string
          id: string
          month: string
          pay_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          month: string
          pay_date: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          month?: string
          pay_date?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          notify_idle: boolean
          notify_payday: boolean
          notify_payday_soon: boolean
          payday_day: number | null
          payday_weekend_rule: string
          salary_wallet_id: string | null
          setup_completed_at: string | null
          setup_step: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          notify_idle?: boolean
          notify_payday?: boolean
          notify_payday_soon?: boolean
          payday_day?: number | null
          payday_weekend_rule?: string
          salary_wallet_id?: string | null
          setup_completed_at?: string | null
          setup_step?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          notify_idle?: boolean
          notify_payday?: boolean
          notify_payday_soon?: boolean
          payday_day?: number | null
          payday_weekend_rule?: string
          salary_wallet_id?: string | null
          setup_completed_at?: string | null
          setup_step?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_salary_wallet_fk"
            columns: ["salary_wallet_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wallet_balances"
            referencedColumns: ["wallet_id", "user_id"]
          },
          {
            foreignKeyName: "profiles_salary_wallet_fk"
            columns: ["salary_wallet_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      push_log: {
        Row: {
          created_at: string
          kind: string
          sent_on: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          kind: string
          sent_on: string
          user_id: string
        }
        Update: {
          created_at?: string
          kind?: string
          sent_on?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_success_at: string | null
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_success_at?: string | null
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_success_at?: string | null
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount: number
          category_id: string | null
          created_at: string
          dedupe_key: string | null
          direction: string | null
          draft_id: string | null
          fee_transaction_id: string | null
          from_wallet_id: string | null
          id: string
          merchant: string | null
          note: string | null
          occurred_at: string
          ref: string | null
          source: string
          source_app: string | null
          to_wallet_id: string | null
          type: string
          user_id: string
          wallet_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          category_id?: string | null
          created_at?: string
          dedupe_key?: string | null
          direction?: string | null
          draft_id?: string | null
          fee_transaction_id?: string | null
          from_wallet_id?: string | null
          id?: string
          merchant?: string | null
          note?: string | null
          occurred_at: string
          ref?: string | null
          source: string
          source_app?: string | null
          to_wallet_id?: string | null
          type: string
          user_id: string
          wallet_id?: string | null
        }
        Update: {
          amount?: number
          category_id?: string | null
          created_at?: string
          dedupe_key?: string | null
          direction?: string | null
          draft_id?: string | null
          fee_transaction_id?: string | null
          from_wallet_id?: string | null
          id?: string
          merchant?: string | null
          note?: string | null
          occurred_at?: string
          ref?: string | null
          source?: string
          source_app?: string | null
          to_wallet_id?: string | null
          type?: string
          user_id?: string
          wallet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transactions_category_id_user_id_fkey"
            columns: ["category_id", "user_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "transactions_draft_id_user_id_fkey"
            columns: ["draft_id", "user_id"]
            isOneToOne: false
            referencedRelation: "drafts"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "transactions_fee_transaction_id_user_id_fkey"
            columns: ["fee_transaction_id", "user_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "transactions_from_wallet_id_user_id_fkey"
            columns: ["from_wallet_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wallet_balances"
            referencedColumns: ["wallet_id", "user_id"]
          },
          {
            foreignKeyName: "transactions_from_wallet_id_user_id_fkey"
            columns: ["from_wallet_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "transactions_to_wallet_id_user_id_fkey"
            columns: ["to_wallet_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wallet_balances"
            referencedColumns: ["wallet_id", "user_id"]
          },
          {
            foreignKeyName: "transactions_to_wallet_id_user_id_fkey"
            columns: ["to_wallet_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "transactions_wallet_id_user_id_fkey"
            columns: ["wallet_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wallet_balances"
            referencedColumns: ["wallet_id", "user_id"]
          },
          {
            foreignKeyName: "transactions_wallet_id_user_id_fkey"
            columns: ["wallet_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      wallet_reconciliations: {
        Row: {
          actual_balance: number
          app_balance: number
          created_at: string
          diff: number
          id: string
          resolution: string
          transaction_id: string | null
          undone_at: string | null
          user_id: string
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          actual_balance: number
          app_balance: number
          created_at?: string
          diff: number
          id?: string
          resolution: string
          transaction_id?: string | null
          undone_at?: string | null
          user_id: string
          wallet_id: string
        }
        Update: {
          actual_balance?: number
          app_balance?: number
          created_at?: string
          diff?: number
          id?: string
          resolution?: string
          transaction_id?: string | null
          undone_at?: string | null
          user_id?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_reconciliations_transaction_id_user_id_fkey"
            columns: ["transaction_id", "user_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "wallet_reconciliations_wallet_id_user_id_fkey"
            columns: ["wallet_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wallet_balances"
            referencedColumns: ["wallet_id", "user_id"]
          },
          {
            foreignKeyName: "wallet_reconciliations_wallet_id_user_id_fkey"
            columns: ["wallet_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      wallets: {
        Row: {
          archived_at: string | null
          bank_code: string | null
          created_at: string
          id: string
          is_salary_account: boolean
          kind: string
          last4: string | null
          name: string
          opening_balance: number
          role: string | null
          sort: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          bank_code?: string | null
          created_at?: string
          id?: string
          is_salary_account?: boolean
          kind?: string
          last4?: string | null
          name: string
          opening_balance?: number
          role?: string | null
          sort?: number
          user_id: string
        }
        Update: {
          archived_at?: string | null
          bank_code?: string | null
          created_at?: string
          id?: string
          is_salary_account?: boolean
          kind?: string
          last4?: string | null
          name?: string
          opening_balance?: number
          role?: string | null
          sort?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallets_bank_code_fkey"
            columns: ["bank_code"]
            isOneToOne: false
            referencedRelation: "banks"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "wallets_bank_code_fkey"
            columns: ["bank_code"]
            isOneToOne: false
            referencedRelation: "master_options"
            referencedColumns: ["code"]
          },
        ]
      }
    }
    Views: {
      connect_tokens_safe: {
        Row: {
          created_at: string | null
          id: string | null
          label: string | null
          last_used_at: string | null
          revoked_at: string | null
          token_hint: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string | null
          label?: string | null
          last_used_at?: string | null
          revoked_at?: string | null
          token_hint?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string | null
          label?: string | null
          last_used_at?: string | null
          revoked_at?: string | null
          token_hint?: string | null
        }
        Relationships: []
      }
      cycle_category_spend: {
        Row: {
          budget: number | null
          category_id: string | null
          category_name: string | null
          cycle_id: string | null
          is_system: boolean | null
          kind: string | null
          remaining: number | null
          sort: number | null
          spent: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      master_options: {
        Row: {
          code: string | null
          name: string | null
          sort: number | null
          type: string | null
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          name?: string | null
          sort?: number | null
          type?: never
        }
        Update: {
          code?: string | null
          name?: string | null
          sort?: number | null
          type?: never
        }
        Relationships: []
      }
      wallet_balances: {
        Row: {
          archived_at: string | null
          balance: number | null
          kind: string | null
          name: string | null
          opening_balance: number | null
          user_id: string | null
          wallet_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      add_category: {
        Args: {
          p_amount: number
          p_cycle_id: string
          p_kind: string
          p_name: string
        }
        Returns: string
      }
      add_wallet: {
        Args: { p_bank_code: string; p_name: string; p_opening_balance: number }
        Returns: string
      }
      archive_category: { Args: { p_category_id: string }; Returns: undefined }
      complete_setup: { Args: { p_test_since: string }; Returns: undefined }
      compute_payday: {
        Args: { p_day: number; p_month: string; p_rule: string }
        Returns: string
      }
      confirm_salary: {
        Args: { p_amount: number; p_cycle_id: string; p_wallet_id: string }
        Returns: string
      }
      create_first_cycle: { Args: { p_budgets: Json }; Returns: string }
      create_transfer: {
        Args: {
          p_amount: number
          p_category_id: string
          p_fee: number
          p_fee_category_id: string
          p_from_wallet_id: string
          p_note: string
          p_occurred_at: string
          p_to_wallet_id: string
        }
        Returns: string
      }
      daily_push_plan: {
        Args: Record<PropertyKey, never>
        Returns: {
          kind: string
          salary_wallet_name: string
          user_id: string
        }[]
      }
      delete_transaction: {
        Args: { p_transaction_id: string }
        Returns: undefined
      }
      discard_draft: { Args: { p_draft_id: string }; Returns: undefined }
      effective_payday: {
        Args: { p_month: string; p_user_id: string }
        Returns: string
      }
      ensure_current_cycle: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          ends_on: string
          id: string
          is_early: boolean
          nominal_payday: string
          salary_amount: number | null
          salary_confirmed_at: string | null
          starts_on: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "cycles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ensure_cycle_for: {
        Args: { p_user_id: string }
        Returns: {
          created_at: string
          ends_on: string
          id: string
          is_early: boolean
          nominal_payday: string
          salary_amount: number | null
          salary_confirmed_at: string | null
          starts_on: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "cycles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      jkt_date: { Args: { ts: string }; Returns: string }
      reconcile_wallet: {
        Args: {
          p_actual_balance: number
          p_category_id: string
          p_expected_app_balance: number
          p_note: string
          p_occurred_at: string
          p_resolution: string
          p_wallet_id: string
        }
        Returns: {
          diff: number
          reconciliation_id: string
          transaction_id: string
        }[]
      }
      rename_wallet: {
        Args: { p_name: string; p_wallet_id: string }
        Returns: undefined
      }
      rotate_connect_token: {
        Args: { p_token_hash: string; p_token_hint: string; p_user_id: string }
        Returns: string
      }
      save_budgets: {
        Args: { p_cycle_id: string; p_items: Json }
        Returns: undefined
      }
      save_draft: {
        Args: {
          p_amount: number
          p_category_id: string
          p_draft_id: string
          p_merchant: string
          p_merchant_key: string
          p_occurred_at: string
          p_remember: boolean
          p_wallet_id: string
        }
        Returns: string
      }
      save_draft_with_note: {
        Args: {
          p_amount: number
          p_category_id: string
          p_draft_id: string
          p_merchant: string
          p_merchant_key: string
          p_note: string
          p_occurred_at: string
          p_remember: boolean
          p_wallet_id: string
        }
        Returns: string
      }
      save_next_budgets: { Args: { p_items: Json }; Returns: undefined }
      save_next_plan: {
        Args: { p_items: Json; p_new: Json }
        Returns: undefined
      }
      save_push_subscription: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_p256dh: string
          p_user_agent: string
        }
        Returns: undefined
      }
      save_transfer_draft: {
        Args: {
          p_amount: number
          p_draft_id: string
          p_from_wallet_id: string
          p_occurred_at: string
          p_to_wallet_id: string
        }
        Returns: string
      }
      save_transfer_draft_with_note: {
        Args: {
          p_amount: number
          p_draft_id: string
          p_from_wallet_id: string
          p_note: string
          p_occurred_at: string
          p_to_wallet_id: string
        }
        Returns: string
      }
      set_category_budget: {
        Args: {
          p_amount: number
          p_category_id: string
          p_cycle_id: string
          p_forward: boolean
        }
        Returns: undefined
      }
      set_next_payday: { Args: { p_pay_date: string }; Returns: undefined }
      set_opening_balance: {
        Args: { p_amount: number; p_wallet_id: string }
        Returns: undefined
      }
      setup_save_payday: {
        Args: { p_day: number; p_rule: string; p_salary_wallet_id: string }
        Returns: undefined
      }
      setup_save_wallets: { Args: { p_wallets: Json }; Returns: undefined }
      undo_reconciliation: {
        Args: { p_reconciliation_id: string }
        Returns: undefined
      }
      undo_save_draft: { Args: { p_draft_id: string }; Returns: undefined }
      update_category_and_budget: {
        Args: {
          p_amount: number
          p_category_id: string
          p_cycle_id: string
          p_forward: boolean
          p_kind?: string
          p_name: string
        }
        Returns: undefined
      }
      update_payday_settings: {
        Args: { p_day: number; p_rule: string; p_salary_wallet_id: string }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
