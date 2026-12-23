
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "club_added_names": {
                  Row: {
                    "club_id": string,"player_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "club_id": string,"player_id": string,"user_id": string
                  }
                  Update: {
                    "club_id"?: string,"player_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_added_names_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    }
                  ]
                },"club_keys": {
                  Row: {
                    "club_id": string,"join_key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "club_id": string,"join_key": string
                  }
                  Update: {
                    "club_id"?: string,"join_key"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_keys_club_id_fkey"
      columns: ["club_id"]
isOneToOne: true
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    }
                  ]
                },"club_members": {
                  Row: {
                    "club_id": string,"created_at": string,"player_id": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "club_id": string,"created_at"?: string,"player_id": string,"role"?: string,"user_id": string
                  }
                  Update: {
                    "club_id"?: string,"created_at"?: string,"player_id"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "club_members_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    }
                  ]
                },"clubs": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"owner_id": string,"players": NonNullable<Json>,"sports": (string)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"name": string,"owner_id": string,"players"?: NonNullable<Json>,"sports"?: (string)[],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"owner_id"?: string,"players"?: NonNullable<Json>,"sports"?: (string)[],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"dynamic_urls": {
                  Row: {
                    "created_at": string,"current_match_id": string | null,"first_bound_at": string | null,"id": string,"name": string,"owner_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"current_match_id"?: string | null,"first_bound_at"?: string | null,"id": string,"name"?: string,"owner_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"current_match_id"?: string | null,"first_bound_at"?: string | null,"id"?: string,"name"?: string,"owner_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "dynamic_urls_current_match_id_fkey"
      columns: ["current_match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "device_id": string,"id": string,"inserted_at": string,"match_id": string,"payload": NonNullable<Json>,"ts": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "device_id": string,"id": string,"inserted_at"?: string,"match_id": string,"payload"?: NonNullable<Json>,"ts": string,"type": string
                  }
                  Update: {
                    "device_id"?: string,"id"?: string,"inserted_at"?: string,"match_id"?: string,"payload"?: NonNullable<Json>,"ts"?: string,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_match_id_fkey"
      columns: ["match_id"]
isOneToOne: false
      referencedRelation: "matches"
      referencedColumns: ["id"]
    }
                  ]
                },"match_keys": {
                  Row: {
                    "match_id": string,"owner_key": string,"scorer_key": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "match_id": string,"owner_key": string,"scorer_key"?: string | null
                  }
                  Update: {
                    "match_id"?: string,"owner_key"?: string,"scorer_key"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "match_keys_match_id_fkey"
      columns: ["match_id"]
isOneToOne: true
      referencedRelation: "matches"
      referencedColumns: ["id"]
    }
                  ]
                },"matches": {
                  Row: {
                    "active_scorer_at": string | null,"active_scorer_device_id": string | null,"category": string | null,"club_id": string | null,"club_players": Json | null,"colors": NonNullable<Json>,"config": NonNullable<Json>,"court_label": string | null,"created_at": string,"ended_at": string | null,"event_name": string | null,"id": string,"is_doubles": boolean,"keys_reset_at": string | null,"overlay_theme_id": string,"owner_id": string | null,"players": NonNullable<Json>,"rally_shots": Json | null,"round": string | null,"sport_family": string,"sport_preset": string,"started_at": string | null,"team_name_a": string | null,"team_name_b": string | null,"updated_at": string,"venue": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active_scorer_at"?: string | null,"active_scorer_device_id"?: string | null,"category"?: string | null,"club_id"?: string | null,"club_players"?: Json | null,"colors"?: NonNullable<Json>,"config"?: NonNullable<Json>,"court_label"?: string | null,"created_at"?: string,"ended_at"?: string | null,"event_name"?: string | null,"id": string,"is_doubles"?: boolean,"keys_reset_at"?: string | null,"overlay_theme_id"?: string,"owner_id"?: string | null,"players"?: NonNullable<Json>,"rally_shots"?: Json | null,"round"?: string | null,"sport_family": string,"sport_preset": string,"started_at"?: string | null,"team_name_a"?: string | null,"team_name_b"?: string | null,"updated_at"?: string,"venue"?: string | null
                  }
                  Update: {
                    "active_scorer_at"?: string | null,"active_scorer_device_id"?: string | null,"category"?: string | null,"club_id"?: string | null,"club_players"?: Json | null,"colors"?: NonNullable<Json>,"config"?: NonNullable<Json>,"court_label"?: string | null,"created_at"?: string,"ended_at"?: string | null,"event_name"?: string | null,"id"?: string,"is_doubles"?: boolean,"keys_reset_at"?: string | null,"overlay_theme_id"?: string,"owner_id"?: string | null,"players"?: NonNullable<Json>,"rally_shots"?: Json | null,"round"?: string | null,"sport_family"?: string,"sport_preset"?: string,"started_at"?: string | null,"team_name_a"?: string | null,"team_name_b"?: string | null,"updated_at"?: string,"venue"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "matches_club_id_fkey"
      columns: ["club_id"]
isOneToOne: false
      referencedRelation: "clubs"
      referencedColumns: ["id"]
    }
                  ]
                },"role_permissions": {
                  Row: {
                    "id": number,"permission": Database["public"]['Enums']["app_permission"],"role": Database["public"]['Enums']["app_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: number,"permission": Database["public"]['Enums']["app_permission"],"role": Database["public"]['Enums']["app_role"]
                  }
                  Update: {
                    "id"?: number,"permission"?: Database["public"]['Enums']["app_permission"],"role"?: Database["public"]['Enums']["app_role"]
                  }
                  Relationships: [
                    
                  ]
                },"user_roles": {
                  Row: {
                    "id": number,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: number,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  Update: {
                    "id"?: number,"role"?: Database["public"]['Enums']["app_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"users": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"display_name": string | null,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"display_name"?: string | null,"id": string,"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"display_name"?: string | null,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_club_players":
{ Args: { "p_club_id": string,"p_names": (string)[] }; Returns: {
              "created_at": string,
"id": string,
"name": string,
"owner_id": string,
"players": NonNullable<Json>,
"sports": (string)[],
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "clubs"
        isOneToOne: false
        isSetofReturn: true
      } },
"append_event_with_token":
{ Args: { "p_device_id": string,"p_event_id": string,"p_match_id": string,"p_payload": Json,"p_token": string,"p_ts": string,"p_type": string }; Returns: undefined
                           },
"assert_can_score":
{ Args: { "p_key": string,"p_match_id": string }; Returns: undefined
                           },
"assert_owner":
{ Args: { "p_key": string,"p_match_id": string }; Returns: undefined
                           },
"authorize":
{ Args: { "requested_permission": Database["public"]['Enums']["app_permission"] }; Returns: boolean
                           },
"check_club_join_key":
{ Args: { "p_club_id": string,"p_key": string }; Returns: boolean
                           },
"claim_matches":
{ Args: { "p_keys": (string)[],"p_match_ids": (string)[] }; Returns: number
                           },
"claim_scoring":
{ Args: { "p_device_id": string,"p_match_id": string,"p_token"?: string }; Returns: undefined
                           },
"cleanup_anonymous_matches":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"club_join_key":
{ Args: { "p_club_id": string,"p_reset"?: boolean }; Returns: string
                           },
"club_put_name":
{ Args: { "p_club_id": string,"p_name": string }; Returns: string
                           },
"club_role":
{ Args: { "p_club_id": string }; Returns: string
                           },
"create_match":
{ Args: { "p_match": Json }; Returns: string
                           },
"custom_access_token_hook":
{ Args: { "event": Json }; Returns: Json
                           },
"delete_events_with_token":
{ Args: { "p_event_ids": (string)[],"p_match_id": string,"p_token": string }; Returns: undefined
                           },
"delete_match":
{ Args: { "p_key"?: string,"p_match_id": string }; Returns: undefined
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"get_club":
{ Args: { "p_club_id": string }; Returns: {
              "created_at": string,
"id": string,
"name": string,
"owner_id": string,
"players": NonNullable<Json>,
"sports": (string)[],
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "clubs"
        isOneToOne: false
        isSetofReturn: true
      } },
"get_club_members":
{ Args: { "p_club_id": string }; Returns: {
              "avatar_url": string,"display_name": string,"email_hint": string,"is_me": boolean,"is_owner": boolean,"player_id": string,"role": string
            }[]
                           },
"get_clubs_i_run":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,
"id": string,
"name": string,
"owner_id": string,
"players": NonNullable<Json>,
"sports": (string)[],
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "clubs"
        isOneToOne: false
        isSetofReturn: true
      } },
"get_my_memberships":
{ Args: Record<PropertyKey, never>; Returns: {
              "club_id": string,"club_name": string,"player_id": string,"player_name": string,"role": string,"sports": (string)[]
            }[]
                           },
"get_my_permissions":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"join_club":
{ Args: { "p_club_id": string,"p_key": string,"p_player_id": string }; Returns: undefined
                           },
"join_club_as_new":
{ Args: { "p_club_id": string,"p_key": string,"p_name": string }; Returns: string
                           },
"match_role":
{ Args: { "p_key"?: string,"p_match_id": string }; Returns: string
                           },
"new_match_key":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"scorer_key":
{ Args: { "p_key"?: string,"p_match_id": string,"p_reset"?: boolean }; Returns: string
                           },
"set_club_role":
{ Args: { "p_club_id": string,"p_player_id": string,"p_role": string }; Returns: undefined
                           },
"unlink_club_player":
{ Args: { "p_club_id": string,"p_player_id": string }; Returns: undefined
                           },
"update_match":
{ Args: { "p_key"?: string,"p_match_id": string,"p_patch": Json }; Returns: {
              "active_scorer_at": string | null,
"active_scorer_device_id": string | null,
"category": string | null,
"club_id": string | null,
"club_players": Json | null,
"colors": NonNullable<Json>,
"config": NonNullable<Json>,
"court_label": string | null,
"created_at": string,
"ended_at": string | null,
"event_name": string | null,
"id": string,
"is_doubles": boolean,
"keys_reset_at": string | null,
"overlay_theme_id": string,
"owner_id": string | null,
"players": NonNullable<Json>,
"rally_shots": Json | null,
"round": string | null,
"sport_family": string,
"sport_preset": string,
"started_at": string | null,
"team_name_a": string | null,
"team_name_b": string | null,
"updated_at": string,
"venue": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "matches"
        isOneToOne: true
        isSetofReturn: false
      } }
          }
          Enums: {
            "app_permission": "match.create"|"match.update.own"|"match.delete.own"|"theme.use.free"|"theme.use.pro"|"branding.custom"|"admin.users.manage_roles"|"admin.themes.publish","app_role": "admin"|"free"|"pro"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "app_permission": ["match.create", "match.update.own", "match.delete.own", "theme.use.free", "theme.use.pro", "branding.custom", "admin.users.manage_roles", "admin.themes.publish"],"app_role": ["admin", "free", "pro"]
          }
        }
} as const
