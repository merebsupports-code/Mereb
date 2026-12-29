package com.addisbridge.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "roles")
public class Role {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true, length = 50)
    private String name;
    @Column(name = "display_name", nullable = false, length = 80)
    private String displayName;
    private String description;

    public Role() {}
    public Role(String name, String displayName, String description) {
        this.name = name; this.displayName = displayName; this.description = description;
    }
    public Long getId() { return id; }
    public String getName() { return name; }
    public String getDisplayName() { return displayName; }
    public String getDescription() { return description; }
}
