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
      alunos: {
        Row: {
          cadastro_em: string | null
          created_at: string
          enviado_em: string | null
          foto: string | null
          id: string
          nome: string
          objetivo: string
          plano_enviado: Json | null
          rascunho: NonNullable<Json>
          token: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          cadastro_em?: string | null
          created_at?: string
          enviado_em?: string | null
          foto?: string | null
          id?: string
          nome: string
          objetivo?: string
          plano_enviado?: Json | null
          rascunho?: NonNullable<Json>
          token?: string
          whatsapp: string
        }
        Update: {
          cadastro_em?: string | null
          created_at?: string
          enviado_em?: string | null
          foto?: string | null
          id?: string
          nome?: string
          objetivo?: string
          plano_enviado?: Json | null
          rascunho?: NonNullable<Json>
          token?: string
          whatsapp?: string
        }
        Relationships: []
      }
      professor: {
        Row: {
          id: number
          nome: string
          updated_at: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          nome?: string
          updated_at?: string
          whatsapp?: string
        }
        Update: {
          id?: number
          nome?: string
          updated_at?: string
          whatsapp?: string
        }
        Relationships: []
      }
      provas: {
        Row: {
          aluno_id: string
          created_at: string
          data_prova: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          created_at?: string
          data_prova: string
          id?: string
          nome: string
        }
        Update: {
          aluno_id?: string
          created_at?: string
          data_prova?: string
          id?: string
          nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "provas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
        ]
      }
      semanas_aluno: {
        Row: {
          aluno_id: string
          enviado_em: string | null
          id: string
          plano_enviado: Json | null
          rascunho: NonNullable<Json>
          semana: string
          tema: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          enviado_em?: string | null
          id?: string
          plano_enviado?: Json | null
          rascunho?: NonNullable<Json>
          semana: string
          tema?: string
        }
        Update: {
          aluno_id?: string
          enviado_em?: string | null
          id?: string
          plano_enviado?: Json | null
          rascunho?: NonNullable<Json>
          semana?: string
          tema?: string
        }
        Relationships: [
          {
            foreignKeyName: "semanas_aluno_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
        ]
      }
      treinos_feitos: {
        Row: {
          aluno_id: string
          atualizado_em: string | null
          avaliacao: Json | null
          avaliacao_vista_em: string | null
          created_at: string
          dia: string
          dia_index: number
          envio_cancelado: boolean
          foto: string | null
          id: string
          km: string
          liberar_em: string | null
          oculto_aluno_em: string | null
          oculto_professor_em: string | null
          onde_acertei: string
          onde_errei: string
          pace: string
          revisado_em: string | null
          semana: string
          tempo: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          atualizado_em?: string | null
          avaliacao?: Json | null
          avaliacao_vista_em?: string | null
          created_at?: string
          dia: string
          dia_index: number
          envio_cancelado?: boolean
          foto?: string | null
          id?: string
          km: string
          liberar_em?: string | null
          oculto_aluno_em?: string | null
          oculto_professor_em?: string | null
          onde_acertei?: string
          onde_errei?: string
          pace?: string
          revisado_em?: string | null
          semana: string
          tempo: string
        }
        Update: {
          aluno_id?: string
          atualizado_em?: string | null
          avaliacao?: Json | null
          avaliacao_vista_em?: string | null
          created_at?: string
          dia?: string
          dia_index?: number
          envio_cancelado?: boolean
          foto?: string | null
          id?: string
          km?: string
          liberar_em?: string | null
          oculto_aluno_em?: string | null
          oculto_professor_em?: string | null
          onde_acertei?: string
          onde_errei?: string
          pace?: string
          revisado_em?: string | null
          semana?: string
          tempo?: string
        }
        Relationships: [
          {
            foreignKeyName: "treinos_feitos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
        ]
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
