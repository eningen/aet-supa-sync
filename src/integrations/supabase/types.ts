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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      aet_audit_items: {
        Row: {
          answer: string
          audit_id: string
          category: string
          created_at: string
          exec_result: Json | null
          expected: string
          id: string
          max_score: number
          problem_id: string
          prompt: string
          reason: string
          score: number
          status: string
        }
        Insert: {
          answer?: string
          audit_id: string
          category: string
          created_at?: string
          exec_result?: Json | null
          expected?: string
          id?: string
          max_score?: number
          problem_id: string
          prompt: string
          reason?: string
          score?: number
          status: string
        }
        Update: {
          answer?: string
          audit_id?: string
          category?: string
          created_at?: string
          exec_result?: Json | null
          expected?: string
          id?: string
          max_score?: number
          problem_id?: string
          prompt?: string
          reason?: string
          score?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "aet_audit_items_audit_id_fkey"
            columns: ["audit_id"]
            isOneToOne: false
            referencedRelation: "aet_audits"
            referencedColumns: ["id"]
          },
        ]
      }
      aet_audits: {
        Row: {
          accuracy: number | null
          category_scores: Json
          counts: Json
          created_at: string
          error: string | null
          finished_at: string | null
          gpt_reference: Json
          grading_method: string
          id: string
          max_score: number
          reliability: Json
          status: string
          test_version: string
          total_score: number
        }
        Insert: {
          accuracy?: number | null
          category_scores?: Json
          counts?: Json
          created_at?: string
          error?: string | null
          finished_at?: string | null
          gpt_reference?: Json
          grading_method?: string
          id?: string
          max_score?: number
          reliability?: Json
          status?: string
          test_version: string
          total_score?: number
        }
        Update: {
          accuracy?: number | null
          category_scores?: Json
          counts?: Json
          created_at?: string
          error?: string | null
          finished_at?: string | null
          gpt_reference?: Json
          grading_method?: string
          id?: string
          max_score?: number
          reliability?: Json
          status?: string
          test_version?: string
          total_score?: number
        }
        Relationships: []
      }
      aet_experience: {
        Row: {
          attempts: number
          correct: number
          recent_failures: Json
          type: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          correct?: number
          recent_failures?: Json
          type: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          correct?: number
          recent_failures?: Json
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      aet_knowledge: {
        Row: {
          accepted: boolean
          agree_count: number
          category: string
          confidence: number
          created_at: string
          feedback_score: number
          fingerprint: string
          id: string
          sources: Json
          summary: string
          terms: string[]
          title: string
          total_sources: number
          updated_at: string
        }
        Insert: {
          accepted?: boolean
          agree_count?: number
          category: string
          confidence?: number
          created_at?: string
          feedback_score?: number
          fingerprint: string
          id?: string
          sources?: Json
          summary?: string
          terms?: string[]
          title: string
          total_sources?: number
          updated_at?: string
        }
        Update: {
          accepted?: boolean
          agree_count?: number
          category?: string
          confidence?: number
          created_at?: string
          feedback_score?: number
          fingerprint?: string
          id?: string
          sources?: Json
          summary?: string
          terms?: string[]
          title?: string
          total_sources?: number
          updated_at?: string
        }
        Relationships: []
      }
      aet_learn_runs: {
        Row: {
          accepted: number
          finished_at: string | null
          id: string
          items_seen: number
          note: string | null
          rejected: number
          started_at: string
        }
        Insert: {
          accepted?: number
          finished_at?: string | null
          id?: string
          items_seen?: number
          note?: string | null
          rejected?: number
          started_at?: string
        }
        Update: {
          accepted?: number
          finished_at?: string | null
          id?: string
          items_seen?: number
          note?: string | null
          rejected?: number
          started_at?: string
        }
        Relationships: []
      }
      aet_skills: {
        Row: {
          evidence: Json
          id: string
          updated_at: string
          validated: boolean
          version: number
        }
        Insert: {
          evidence?: Json
          id: string
          updated_at?: string
          validated?: boolean
          version?: number
        }
        Update: {
          evidence?: Json
          id?: string
          updated_at?: string
          validated?: boolean
          version?: number
        }
        Relationships: []
      }
      aet_train_runs: {
        Row: {
          attempted: number
          audit_id: string | null
          correct: number
          finished_at: string | null
          id: string
          note: string | null
          started_at: string
        }
        Insert: {
          attempted?: number
          audit_id?: string | null
          correct?: number
          finished_at?: string | null
          id?: string
          note?: string | null
          started_at?: string
        }
        Update: {
          attempted?: number
          audit_id?: string | null
          correct?: number
          finished_at?: string | null
          id?: string
          note?: string | null
          started_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
  public: {
    Enums: {},
  },
} as const
