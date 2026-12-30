package com.addisbridge.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "user_profiles")
public class UserProfile {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @OneToOne @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;
    @Column(name = "full_name", nullable = false, length = 160)
    private String fullName;
    private String phone;
    private String region = "Addis Ababa";
    private String city = "Addis Ababa";
    private String address;
    @Column(columnDefinition = "TEXT")
    private String bio;
    @Column(name = "avatar_initials", length = 8)
    private String avatarInitials;
    @Column(name = "photo_stored_name", length = 255)
    private String photoStoredName;
    @Column(name = "photo_storage_file_id")
    private Long photoStorageFileId;

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getRegion() { return region; }
    public void setRegion(String region) { this.region = region; }
    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
    public String getBio() { return bio; }
    public void setBio(String bio) { this.bio = bio; }
    public String getAvatarInitials() { return avatarInitials; }
    public void setAvatarInitials(String avatarInitials) { this.avatarInitials = avatarInitials; }
    public String getPhotoStoredName() { return photoStoredName; }
    public void setPhotoStoredName(String photoStoredName) { this.photoStoredName = photoStoredName; }
    public Long getPhotoStorageFileId() { return photoStorageFileId; }
    public void setPhotoStorageFileId(Long photoStorageFileId) { this.photoStorageFileId = photoStorageFileId; }
}
