package com.homelab.web.domain.personal;

import com.homelab.web.global.entity.BaseTimeEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDate;

@Entity
@Table(name = "diary")
public class Diary extends BaseTimeEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "entry_date", nullable = false, unique = true)
    private LocalDate entryDate;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "content", nullable = false, columnDefinition = "MEDIUMTEXT")
    private String content;

    @Column(name = "mood", length = 30)
    private String mood;

    protected Diary() {
    }

    public Diary(LocalDate entryDate, String title, String content, String mood) {
        this.entryDate = entryDate;
        this.title = title;
        this.content = content;
        this.mood = mood;
    }

    public void update(LocalDate entryDate, String title, String content, String mood) {
        this.entryDate = entryDate;
        this.title = title;
        this.content = content;
        this.mood = mood;
    }

    public Long getId() {
        return id;
    }

    public LocalDate getEntryDate() {
        return entryDate;
    }

    public String getTitle() {
        return title;
    }

    public String getContent() {
        return content;
    }

    public String getMood() {
        return mood;
    }
}
